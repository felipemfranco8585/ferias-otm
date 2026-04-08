import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { prisma } from '../../lib/prisma'
import { JwtPayload } from '../../middleware/auth'

export async function loginUser(enterpriseId: string, password: string) {
  const user = await prisma.user.findUnique({
    where: { enterpriseId },
    include: { project: { select: { code: true, name: true } } },
  })

  if (!user || !user.active) {
    throw new Error('Credenciais inválidas ou conta não verificada')
  }

  if (!user.emailVerified) {
    throw new Error('Email não verificado. Verifique sua caixa de entrada.')
  }

  const valid = await bcrypt.compare(password, user.passwordHash)
  if (!valid) throw new Error('Credenciais inválidas ou conta não verificada')

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  })

  const payload: JwtPayload = {
    userId: user.id,
    role: user.role,
    projectId: user.projectId,
    managerId: user.managerId,
  }

  const accessToken = jwt.sign(payload, process.env.JWT_SECRET!, {
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
  })

  const refreshToken = jwt.sign(
    { userId: user.id },
    process.env.REFRESH_TOKEN_SECRET!,
    { expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '7d' }
  )

  return {
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      enterpriseId: user.enterpriseId,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      project: user.project,
      managerId: user.managerId,
    },
  }
}

export async function refreshAccessToken(refreshToken: string) {
  let payload: { userId: string }
  try {
    payload = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET!) as { userId: string }
  } catch {
    throw new Error('Refresh token inválido')
  }

  const user = await prisma.user.findUnique({ where: { id: payload.userId } })
  if (!user || !user.active) throw new Error('Usuário não encontrado')

  const newPayload: JwtPayload = {
    userId: user.id,
    role: user.role,
    projectId: user.projectId,
    managerId: user.managerId,
  }

  const accessToken = jwt.sign(newPayload, process.env.JWT_SECRET!, {
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
  })

  return { accessToken }
}
