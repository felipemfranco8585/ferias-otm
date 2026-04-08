import { prisma } from '../../lib/prisma'
import { calcWorkingDays, calcCalendarDays } from '../../utils/vacationCalc'
import { sendVacationApprovedEmail, sendVacationRejectedEmail, sendVacationSubmittedEmail } from '../../lib/mailer'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { z } from 'zod'
import { createVacationSchema, listVacationsSchema, reviewVacationSchema } from './vacation.schema'

function fmtDate(d: Date) {
  return format(d, 'dd/MM/yyyy', { locale: ptBR })
}

type CreateInput = z.infer<typeof createVacationSchema>
type ReviewInput = z.infer<typeof reviewVacationSchema>
type ListInput = z.infer<typeof listVacationsSchema>

const requestSelect = {
  id: true,
  type: true,
  status: true,
  startDate: true,
  endDate: true,
  totalDays: true,
  calendarDays: true,
  year: true,
  reason: true,
  rejectionReason: true,
  submittedAt: true,
  reviewedAt: true,
  employee: { select: { id: true, firstName: true, lastName: true, enterpriseId: true, project: { select: { code: true, name: true } } } },
  approver: { select: { id: true, firstName: true, lastName: true } },
  approvalHistory: { orderBy: { createdAt: 'asc' as const }, include: { actor: { select: { firstName: true, lastName: true, role: true } } } },
}

export async function createVacationRequest(employeeId: string, data: CreateInput) {
  const employee = await prisma.user.findUnique({ where: { id: employeeId } })
  if (!employee) throw new Error('Usuário não encontrado')

  const year = data.year || data.startDate.getFullYear()

  // Buscar feriados do projeto
  const holidays = employee.projectId ? await prisma.publicHoliday.findMany({
    where: {
      projectId: employee.projectId,
      date: { gte: data.startDate, lte: data.endDate },
    },
  }) : []
  const holidayDates = holidays.map(h => h.date)

  const totalDays = calcWorkingDays(data.startDate, data.endDate, holidayDates)
  const calendarDays = calcCalendarDays(data.startDate, data.endDate)

  // Verificar saldo
  const balance = await prisma.vacationBalance.findUnique({
    where: { userId_year: { userId: employeeId, year } },
  })
  if (!balance) throw new Error(`Saldo de férias para ${year} não encontrado`)

  const availableDays = balance.totalDays + balance.carriedOverDays - balance.usedDays - balance.pendingDays
  if (totalDays > availableDays) {
    throw new Error(`Saldo insuficiente. Disponível: ${availableDays} dias, Solicitado: ${totalDays} dias`)
  }

  // Verificar sobreposição
  const overlap = await prisma.vacationRequest.findFirst({
    where: {
      employeeId,
      status: { in: ['PENDING', 'APPROVED'] },
      OR: [
        { startDate: { lte: data.endDate }, endDate: { gte: data.startDate } },
      ],
    },
  })
  if (overlap) throw new Error('Já existe uma solicitação de férias para o período informado')

  const request = await prisma.$transaction(async (tx) => {
    const req = await tx.vacationRequest.create({
      data: {
        employeeId,
        type: data.type,
        startDate: data.startDate,
        endDate: data.endDate,
        totalDays,
        calendarDays,
        year,
        reason: data.reason,
      },
      select: requestSelect,
    })

    await tx.approvalHistory.create({
      data: {
        requestId: req.id,
        actorId: employeeId,
        fromStatus: 'PENDING',
        toStatus: 'PENDING',
        comment: 'Solicitação criada',
      },
    })

    // Reservar saldo pendente
    await tx.vacationBalance.update({
      where: { userId_year: { userId: employeeId, year } },
      data: { pendingDays: { increment: totalDays } },
    })

    return req
  })

  // Notificar gestor por email (fire-and-forget)
  if (employee.managerId) {
    const manager = await prisma.user.findUnique({ where: { id: employee.managerId } })
    if (manager) {
      sendVacationSubmittedEmail(
        manager.email,
        `${manager.firstName} ${manager.lastName}`,
        `${employee.firstName} ${employee.lastName}`,
        fmtDate(data.startDate),
        fmtDate(data.endDate),
        totalDays
      ).catch(e => console.error('[mailer] sendVacationSubmitted:', e))
    }
  }

  return request
}

export async function reviewVacationRequest(
  requestId: string,
  approverId: string,
  approverRole: string,
  data: ReviewInput
) {
  const request = await prisma.vacationRequest.findUnique({
    where: { id: requestId },
    include: { employee: true },
  })
  if (!request) throw new Error('Solicitação não encontrada')
  if (request.status !== 'PENDING') throw new Error('Solicitação não está pendente')

  // Verificar permissão: gestor só aprova sua equipe
  if (approverRole === 'MANAGER') {
    if (request.employee.managerId !== approverId) {
      throw new Error('Você não tem permissão para aprovar esta solicitação')
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.vacationRequest.update({
      where: { id: requestId },
      data: {
        status: data.status,
        approverId,
        reviewedAt: new Date(),
        rejectionReason: data.rejectionReason,
      },
    })

    await tx.approvalHistory.create({
      data: {
        requestId,
        actorId: approverId,
        fromStatus: 'PENDING',
        toStatus: data.status,
        comment: data.comment || data.rejectionReason,
      },
    })

    const year = request.year
    if (data.status === 'APPROVED') {
      await tx.vacationBalance.update({
        where: { userId_year: { userId: request.employeeId, year } },
        data: {
          pendingDays: { decrement: request.totalDays },
          usedDays: { increment: request.totalDays },
        },
      })
    } else {
      // Rejected - liberar pendingDays
      await tx.vacationBalance.update({
        where: { userId_year: { userId: request.employeeId, year } },
        data: { pendingDays: { decrement: request.totalDays } },
      })
    }
  })

  // Notificar funcionário por email (fire-and-forget)
  const startFmt = fmtDate(request.startDate)
  const endFmt = fmtDate(request.endDate)
  if (data.status === 'APPROVED') {
    sendVacationApprovedEmail(
      request.employee.email, `${request.employee.firstName} ${request.employee.lastName}`,
      startFmt, endFmt, request.totalDays
    ).catch(e => console.error('[mailer] sendApproved:', e))
  } else {
    sendVacationRejectedEmail(
      request.employee.email, `${request.employee.firstName} ${request.employee.lastName}`,
      startFmt, endFmt, data.rejectionReason
    ).catch(e => console.error('[mailer] sendRejected:', e))
  }

  return prisma.vacationRequest.findUnique({ where: { id: requestId }, select: requestSelect })
}

export async function cancelVacationRequest(requestId: string, employeeId: string) {
  const request = await prisma.vacationRequest.findUnique({ where: { id: requestId } })
  if (!request) throw new Error('Solicitação não encontrada')
  if (request.employeeId !== employeeId) throw new Error('Acesso negado')
  if (!['PENDING'].includes(request.status)) throw new Error('Apenas solicitações pendentes podem ser canceladas')

  await prisma.$transaction(async (tx) => {
    await tx.vacationRequest.update({
      where: { id: requestId },
      data: { status: 'CANCELLED' },
    })
    await tx.approvalHistory.create({
      data: {
        requestId,
        actorId: employeeId,
        fromStatus: 'PENDING',
        toStatus: 'CANCELLED',
        comment: 'Cancelado pelo funcionário',
      },
    })
    await tx.vacationBalance.update({
      where: { userId_year: { userId: request.employeeId, year: request.year } },
      data: { pendingDays: { decrement: request.totalDays } },
    })
  })

  return { success: true }
}

export async function listVacationRequests(requesterId: string, requesterRole: string, params: ListInput) {
  const { page, pageSize, status, year, employeeId, projectId, startFrom, startTo } = params
  const skip = (page - 1) * pageSize

  const where: Record<string, unknown> = {}

  if (requesterRole === 'EMPLOYEE') {
    where.employeeId = requesterId
  } else if (requesterRole === 'MANAGER') {
    // Apenas solicitações da sua equipe
    const teamIds = (await prisma.user.findMany({
      where: { managerId: requesterId, active: true },
      select: { id: true },
    })).map(u => u.id)
    where.employeeId = { in: [...teamIds, requesterId] }
  }
  // SUPER_ADMIN: sem filtro por padrão

  if (status) where.status = status
  if (year) where.year = year
  if (employeeId && requesterRole !== 'EMPLOYEE') where.employeeId = employeeId
  if (projectId) where.employee = { projectId }
  if (startFrom || startTo) {
    where.startDate = {}
    if (startFrom) (where.startDate as Record<string, unknown>).gte = new Date(startFrom)
    if (startTo) (where.startDate as Record<string, unknown>).lte = new Date(startTo)
  }

  const [requests, total] = await Promise.all([
    prisma.vacationRequest.findMany({
      where,
      select: requestSelect,
      skip,
      take: pageSize,
      orderBy: { submittedAt: 'desc' },
    }),
    prisma.vacationRequest.count({ where }),
  ])

  return { requests, total, page, pageSize, totalPages: Math.ceil(total / pageSize) }
}

export async function getVacationBalance(userId: string, year?: number) {
  const targetYear = year || new Date().getFullYear()
  const balance = await prisma.vacationBalance.findUnique({
    where: { userId_year: { userId, year: targetYear } },
  })
  if (!balance) {
    return { userId, year: targetYear, totalDays: 0, usedDays: 0, pendingDays: 0, carriedOverDays: 0, availableDays: 0 }
  }
  const availableDays = balance.totalDays + balance.carriedOverDays - balance.usedDays - balance.pendingDays
  return { ...balance, availableDays }
}

export async function getPendingForManager(managerId: string, role: string) {
  // SUPER_ADMIN e ADMIN vêem todas as solicitações pendentes
  if (role === 'SUPER_ADMIN' || role === 'ADMIN') {
    return prisma.vacationRequest.findMany({
      where: { status: 'PENDING' },
      select: requestSelect,
      orderBy: { submittedAt: 'asc' },
    })
  }

  const teamIds = (await prisma.user.findMany({
    where: { managerId, active: true },
    select: { id: true },
  })).map(u => u.id)

  return prisma.vacationRequest.findMany({
    where: { employeeId: { in: teamIds }, status: 'PENDING' },
    select: requestSelect,
    orderBy: { submittedAt: 'asc' },
  })
}

export async function getTeamCalendar(managerId: string, year: number, month?: number) {
  const teamIds = (await prisma.user.findMany({
    where: { managerId, active: true },
    select: { id: true },
  })).map(u => u.id)

  const startDate = month
    ? new Date(year, month - 1, 1)
    : new Date(year, 0, 1)
  const endDate = month
    ? new Date(year, month, 0)
    : new Date(year, 11, 31)

  return prisma.vacationRequest.findMany({
    where: {
      employeeId: { in: teamIds },
      status: { in: ['PENDING', 'APPROVED'] },
      startDate: { lte: endDate },
      endDate: { gte: startDate },
    },
    select: {
      id: true, startDate: true, endDate: true, status: true, totalDays: true,
      employee: { select: { id: true, firstName: true, lastName: true } },
    },
    orderBy: { startDate: 'asc' },
  })
}
