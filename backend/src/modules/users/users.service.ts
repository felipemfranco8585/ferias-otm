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
  lastLoginAt: true,
  project: { select: { code: true, name: true } },
  manager: { select: { id: true, firstName: true, lastName: true, enterpriseId: true } },
}

export async function listUsers(params: ListUsersInput) {
  const { page, pageSize, projectId, role, managerId, search, active } = params
  const skip = (page - 1) * pageSize

  const where: Record<string, unknown> = {}
  if (projectId) where.projectId = projectId
  if (role) where.role = role
  if (managerId) where.managerId = managerId
  if (active !== undefined) where.active = active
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
  const passwordHash = await bcrypt.hash(data.password, 10)
  const user = await prisma.user.create({
    data: { ...data, passwordHash },
    select: userSelect,
  })

  // Criar saldo de férias para o ano atual
  const project = await prisma.project.findUnique({ where: { id: data.projectId } })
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

export async function toggleUserActive(id: string) {
  const user = await prisma.user.findUnique({ where: { id } })
  if (!user) throw new Error('Usuário não encontrado')
  return prisma.user.update({
    where: { id },
    data: { active: !user.active },
    select: userSelect,
  })
}

export async function resetUserPassword(id: string, newPassword: string) {
  const passwordHash = await bcrypt.hash(newPassword, 10)
  await prisma.user.update({ where: { id }, data: { passwordHash } })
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
