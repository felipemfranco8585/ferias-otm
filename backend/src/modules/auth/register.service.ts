import bcrypt from 'bcryptjs'
import crypto from 'crypto'
import { prisma } from '../../lib/prisma'
import { sendEmailVerification } from '../../lib/mailer'

export interface RegisterInput {
  email: string
  password: string
  firstName: string
  lastName: string
  role?: 'EMPLOYEE' | 'MANAGER'
  projectId: string
  managerId?: string
  department?: string
  position?: string
  hireDate: string
}

export async function registerEmployee(data: RegisterInput) {
  // Verificar se email já existe
  const existing = await prisma.user.findUnique({ where: { email: data.email } })
  if (existing) throw new Error('Este email já está cadastrado')

  // Verificar se projeto existe
  const project = await prisma.project.findUnique({ where: { id: data.projectId } })
  if (!project || !project.active) throw new Error('Projeto não encontrado ou inativo')

  // Verificar se gestor pertence ao mesmo projeto (se informado)
  if (data.managerId) {
    const manager = await prisma.user.findUnique({ where: { id: data.managerId } })
    if (!manager || manager.role !== 'MANAGER' || manager.projectId !== data.projectId) {
      throw new Error('Gestor não encontrado neste projeto')
    }
  }

  // Gerar ID Accenture a partir do nome + email
  const baseId = `${data.firstName.toLowerCase().replace(/\s/g, '.')}.${data.lastName.toLowerCase().replace(/\s/g, '.')}`
  let enterpriseId = baseId
  let suffix = 1
  while (await prisma.user.findUnique({ where: { enterpriseId } })) {
    enterpriseId = `${baseId}${suffix++}`
  }

  const passwordHash = await bcrypt.hash(data.password, 10)
  const verificationToken = crypto.randomBytes(32).toString('hex')
  const verificationExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000) // 24h

  const user = await prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: {
        enterpriseId,
        email: data.email,
        passwordHash,
        firstName: data.firstName,
        lastName: data.lastName,
        role: data.role || 'EMPLOYEE',
        projectId: data.projectId,
        managerId: data.managerId || null,
        department: data.department || null,
        position: data.position || null,
        hireDate: new Date(data.hireDate),
        active: false,         // inativo até verificar email
        emailVerified: false,
        verificationToken,
        verificationExpiry,
      },
    })

    // Criar saldo de férias para o ano atual
    const year = new Date().getFullYear()
    await tx.vacationBalance.create({
      data: { userId: newUser.id, year, totalDays: project.annualVacationDays },
    })

    return newUser
  })

  // Enviar email de verificação
  const verifyUrl = `${process.env.APP_URL || 'http://localhost:5173'}/verificar-email?token=${verificationToken}`
  await sendEmailVerification(user.email, `${user.firstName} ${user.lastName}`, verifyUrl)
    .catch(e => console.error('[mailer] verification email:', e))

  return {
    message: 'Cadastro realizado! Verifique seu email para ativar a conta.',
    enterpriseId: user.enterpriseId,
    email: user.email,
  }
}

export async function verifyEmail(token: string) {
  const user = await prisma.user.findFirst({
    where: {
      verificationToken: token,
      verificationExpiry: { gt: new Date() },
    },
  })

  if (!user) throw new Error('Token de verificação inválido ou expirado')

  await prisma.user.update({
    where: { id: user.id },
    data: {
      emailVerified: true,
      active: true,
      verificationToken: null,
      verificationExpiry: null,
    },
  })

  return {
    message: 'Email verificado com sucesso! Você já pode fazer login.',
    enterpriseId: user.enterpriseId,
  }
}

export async function resendVerification(email: string) {
  const user = await prisma.user.findUnique({ where: { email } })
  if (!user) throw new Error('Email não encontrado')
  if (user.emailVerified) throw new Error('Email já verificado')

  const verificationToken = crypto.randomBytes(32).toString('hex')
  const verificationExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000)

  await prisma.user.update({
    where: { id: user.id },
    data: { verificationToken, verificationExpiry },
  })

  const verifyUrl = `${process.env.APP_URL || 'http://localhost:5173'}/verificar-email?token=${verificationToken}`
  await sendEmailVerification(user.email, `${user.firstName} ${user.lastName}`, verifyUrl)

  return { message: 'Email de verificação reenviado!' }
}

export async function getPublicManagers(projectId: string) {
  return prisma.user.findMany({
    where: { role: 'MANAGER', projectId, active: true },
    select: { id: true, firstName: true, lastName: true, department: true },
    orderBy: { firstName: 'asc' },
  })
}

export async function getPublicProjects() {
  return prisma.project.findMany({
    where: { active: true },
    select: { id: true, name: true, code: true, country: true },
    orderBy: { name: 'asc' },
  })
}
