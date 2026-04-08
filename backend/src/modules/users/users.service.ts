import bcrypt from 'bcryptjs'
import { prisma } from '../../lib/prisma'
import { z } from 'zod'
import { createUserSchema, listUsersSchema, updateUserSchema } from './users.schema'

type CreateUserInput = z.infer<typeof createUserSchema>
type UpdateUserInput = z.infer<typeof updateUserSchema>
type ListUsersInput = z.infer<typeof listUsersSchema>

const userSelect = {
  id: true,
  enterpriseId: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
  projectId: true,
  managerId: true,
  department: true,
  position: true,
  hireDate: true,
  active: true,
  pendingDeletion: true,
  emailVerified: true,
  lastLoginAt: true,
  project: { select: { code: true, name: true } },
  manager: { select: { id: true, firstName: true, lastName: true, enterpriseId: true } },
}

export async function listUsers(params: ListUsersInput) {
  const { page, pageSize, projectId, role, managerId, search, active, pendingDeletion } = params
  const skip = (page - 1) * pageSize

  const where: Record<string, unknown> = {}
  if (projectId) where.projectId = projectId
  if (role) where.role = role
  if (managerId) where.managerId = managerId
  if (active !== undefined) where.active = active
  if (pendingDeletion !== undefined) where.pendingDeletion = pendingDeletion
  if (search) {
    where.OR = [
      { firstName: { contains: search } },
      { lastName: { contains: search } },
      { email: { contains: search } },
      { enterpriseId: { contains: search } },
    ]
  }

  const [users, total] = await Promise.all([
    prisma.user.findMany({ where, select: userSelect, skip, take: pageSize, orderBy: { firstName: 'asc' } }),
    prisma.user.count({ where }),
  ])

  return { users, total, page, pageSize, totalPages: Math.ceil(total / pageSize) }
}

export async function getUserById(id: string) {
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      ...userSelect,
      vacationBalances: { orderBy: { year: 'desc' }, take: 3 },
      subordinates: { select: { id: true, firstName: true, lastName: true, enterpriseId: true, active: true } },
    },
  })
  if (!user) throw new Error('Usuário não encontrado')
  return user
}

export async function createUser(data: CreateUserInput) {
  const { password, firstName: fNameInput, lastName: lNameInput, ...userData } = data

  // Derivar EID do email (mesmo preceito do auto-cadastro)
  const emailPrefix = data.email.split('@')[0].toLowerCase()
  let enterpriseId = emailPrefix
  let suffix = 1
  while (await prisma.user.findUnique({ where: { enterpriseId } })) {
    enterpriseId = `${emailPrefix}${suffix++}`
  }

  // Derivar nome do email se não informado
  const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()
  const parts = emailPrefix.split(/[.\-_]/).filter(Boolean)
  const firstName = fNameInput || capitalize(parts[0] || emailPrefix)
  const lastName = lNameInput || (parts.length > 1 ? capitalize(parts[parts.length - 1]) : firstName)

  const hasPassword = !!(password && password.trim())
  const effectivePassword = hasPassword ? password : 'Accenture@FirstLogin!'
  const passwordHash = await bcrypt.hash(effectivePassword, 10)

  const user = await prisma.user.create({
    data: {
      ...userData,
      enterpriseId,
      firstName,
      lastName,
      passwordHash,
      emailVerified: true,
      mustChangePassword: !hasPassword,
      managerId: userData.managerId || null,
      department: userData.department || null,
      position: userData.position || null,
    },
    select: userSelect,
  })

  // Criar saldo de férias para o ano atual (apenas se tiver projeto)
  const project = data.projectId ? await prisma.project.findUnique({ where: { id: data.projectId } }) : null
  if (project) {
    const currentYear = new Date().getFullYear()
    await prisma.vacationBalance.create({
      data: {
        userId: user.id,
        year: currentYear,
        totalDays: project.annualVacationDays,
      },
    })
  }

  return user
}

export async function updateUser(id: string, data: UpdateUserInput) {
  const user = await prisma.user.update({
    where: { id },
    data,
    select: userSelect,
  })
  return user
}

export async function activateUser(id: string) {
  const user = await prisma.user.findUnique({ where: { id } })
  if (!user) throw new Error('Usuário não encontrado')
  return prisma.user.update({
    where: { id },
    data: { active: true, emailVerified: true },
    select: userSelect,
  })
}

export async function toggleUserActive(id: string) {
  const user = await prisma.user.findUnique({ where: { id } })
  if (!user) throw new Error('Usuário não encontrado')
  const activating = !user.active
  return prisma.user.update({
    where: { id },
    data: {
      active: activating,
      // Ao ativar manualmente, marca email como verificado também
      ...(activating ? { emailVerified: true } : {}),
    },
    select: userSelect,
  })
}

export async function deleteUser(id: string) {
  const user = await prisma.user.findUnique({ where: { id } })
  if (!user) throw new Error('Usuário não encontrado')

  // 1. Desvincula subordinados
  await prisma.user.updateMany({ where: { managerId: id }, data: { managerId: null } })

  // 2. Deleta histórico de aprovações do usuário
  await prisma.approvalHistory.deleteMany({ where: { actorId: id } })

  // 3. Deleta histórico das solicitações do usuário (como employee)
  const requests = await prisma.vacationRequest.findMany({ where: { employeeId: id }, select: { id: true } })
  if (requests.length > 0) {
    await prisma.approvalHistory.deleteMany({ where: { requestId: { in: requests.map(r => r.id) } } })
  }

  // 4. Remove referência como aprovador em outras solicitações
  await prisma.vacationRequest.updateMany({ where: { approverId: id }, data: { approverId: null } })

  // 5. Deleta as solicitações do usuário
  await prisma.vacationRequest.deleteMany({ where: { employeeId: id } })

  // 6. Deleta saldos de férias
  await prisma.vacationBalance.deleteMany({ where: { userId: id } })

  // 7. Deleta o usuário
  await prisma.user.delete({ where: { id } })
}

export async function resetUserPassword(id: string, newPassword: string) {
  const passwordHash = await bcrypt.hash(newPassword, 10)
  await prisma.user.update({ where: { id }, data: { passwordHash } })
}

export async function setInitialPassword(id: string, newPassword: string) {
  const passwordHash = await bcrypt.hash(newPassword, 10)
  await prisma.user.update({
    where: { id },
    data: { passwordHash, mustChangePassword: false },
  })
}

export async function requestDeletion(id: string) {
  const user = await prisma.user.findUnique({ where: { id } })
  if (!user) throw new Error('Usuário não encontrado')
  if (user.role === 'SUPER_ADMIN') throw new Error('Não é possível solicitar exclusão de um Admin LATAM')
  return prisma.user.update({
    where: { id },
    data: { pendingDeletion: true },
    select: userSelect,
  })
}

export async function cancelDeletion(id: string) {
  return prisma.user.update({
    where: { id },
    data: { pendingDeletion: false },
    select: userSelect,
  })
}

export async function getTeamByManager(managerId: string) {
  const subordinates = await prisma.user.findMany({
    where: { managerId, active: true },
    select: {
      ...userSelect,
      vacationBalances: {
        where: { year: new Date().getFullYear() },
        take: 1,
      },
      vacationRequests: {
        where: { status: { in: ['PENDING', 'APPROVED'] } },
        orderBy: { startDate: 'asc' },
        take: 3,
        select: {
          id: true, startDate: true, endDate: true,
          status: true, totalDays: true, type: true,
        },
      },
    },
    orderBy: { firstName: 'asc' },
  })
  return subordinates
}
