import { prisma } from '../../lib/prisma'

export async function getDashboardStats(role: string, userId: string, projectId: string) {
  if (role === 'SUPER_ADMIN' || role === 'ADMIN') {
    const [totalUsers, activeUsers, pendingRequests, projects] = await Promise.all([
      prisma.user.count({ where: { role: { not: 'SUPER_ADMIN' } } }),
      prisma.user.count({ where: { active: true, role: { not: 'SUPER_ADMIN' } } }),
      prisma.vacationRequest.count({ where: { status: 'PENDING' } }),
      prisma.project.findMany({ where: { active: true }, select: { id: true, code: true, name: true } }),
    ])

    const year = new Date().getFullYear()
    const projectStats = await Promise.all(
      projects.map(async (p) => {
        const [employees, pendingCount, totalBalance] = await Promise.all([
          prisma.user.count({ where: { projectId: p.id, active: true, role: { not: 'SUPER_ADMIN' } } }),
          prisma.vacationRequest.count({
            where: { status: 'PENDING', employee: { projectId: p.id, role: { not: 'SUPER_ADMIN' } } },
          }),
          prisma.vacationBalance.aggregate({
            where: { year, user: { projectId: p.id, active: true, role: { not: 'SUPER_ADMIN' } } },
            _sum: { usedDays: true, totalDays: true, pendingDays: true },
          }),
        ])
        const usedDays = totalBalance._sum.usedDays || 0
        const totalDays = totalBalance._sum.totalDays || 0
        const programmedPct = totalDays > 0 ? Math.round((usedDays / totalDays) * 100) : 0
        return { ...p, employees, pendingCount, usedDays, totalDays, programmedPct }
      })
    )

    const requestsByMonth = await prisma.$queryRaw<{ month: number; count: number }[]>`
      SELECT strftime('%m', submittedAt) as month, COUNT(*) as count
      FROM VacationRequest
      WHERE submittedAt >= date('now', '-12 months')
      GROUP BY month
      ORDER BY month
    `

    return { totalUsers, activeUsers, pendingRequests, projectStats, requestsByMonth }
  }

  if (role === 'MANAGER') {
    const year = new Date().getFullYear()
    const teamIds = (await prisma.user.findMany({
      where: { managerId: userId, active: true },
      select: { id: true },
    })).map(u => u.id)

    const [teamSize, pendingCount, approvedCount] = await Promise.all([
      teamIds.length,
      prisma.vacationRequest.count({ where: { employeeId: { in: teamIds }, status: 'PENDING' } }),
      prisma.vacationRequest.count({ where: { employeeId: { in: teamIds }, status: 'APPROVED', year } }),
    ])

    const teamBalances = await prisma.vacationBalance.findMany({
      where: { userId: { in: teamIds }, year },
      include: { user: { select: { firstName: true, lastName: true } } },
    })

    return { teamSize, pendingCount, approvedCount, teamBalances }
  }

  // EMPLOYEE
  const year = new Date().getFullYear()
  const [balance, requests] = await Promise.all([
    prisma.vacationBalance.findUnique({ where: { userId_year: { userId, year } } }),
    prisma.vacationRequest.findMany({
      where: { employeeId: userId },
      orderBy: { submittedAt: 'desc' },
      take: 5,
      select: { id: true, startDate: true, endDate: true, status: true, totalDays: true, type: true },
    }),
  ])

  return { balance, recentRequests: requests }
}

export async function getVacationReport(params: {
  projectId?: string
  year?: number
  status?: string
  startFrom?: string
  startTo?: string
}) {
  const { projectId, year, status, startFrom, startTo } = params
  const where: Record<string, unknown> = {}
  if (status) where.status = status
  if (year) where.year = year
  if (projectId) where.employee = { projectId }
  if (startFrom || startTo) {
    where.startDate = {}
    if (startFrom) (where.startDate as Record<string, unknown>).gte = new Date(startFrom)
    if (startTo) (where.startDate as Record<string, unknown>).lte = new Date(startTo)
  }

  return prisma.vacationRequest.findMany({
    where,
    select: {
      id: true, type: true, status: true, startDate: true, endDate: true,
      totalDays: true, calendarDays: true, year: true, submittedAt: true, reviewedAt: true,
      employee: { select: { firstName: true, lastName: true, enterpriseId: true, department: true, project: { select: { code: true, name: true } } } },
      approver: { select: { firstName: true, lastName: true } },
    },
    orderBy: { submittedAt: 'desc' },
  })
}

export async function getBalanceReport(params: { projectId?: string; year?: number }) {
  const { projectId, year } = params
  const targetYear = year || new Date().getFullYear()

  return prisma.vacationBalance.findMany({
    where: {
      year: targetYear,
      user: { active: true, ...(projectId ? { projectId } : {}) },
    },
    select: {
      year: true, totalDays: true, usedDays: true, pendingDays: true, carriedOverDays: true,
      user: { select: { firstName: true, lastName: true, enterpriseId: true, department: true, project: { select: { code: true, name: true } } } },
    },
    orderBy: [{ user: { project: { code: 'asc' } } }, { user: { firstName: 'asc' } }],
  })
}

export async function getAtRiskReport(year?: number, projectId?: string) {
  const targetYear = year || new Date().getFullYear()
  const usersWithoutVacation = await prisma.user.findMany({
    where: {
      active: true,
      role: 'EMPLOYEE',
      ...(projectId ? { projectId } : {}),
      vacationRequests: {
        none: {
          year: targetYear,
          status: { in: ['PENDING', 'APPROVED'] },
        },
      },
    },
    select: {
      id: true, firstName: true, lastName: true, enterpriseId: true, department: true,
      hireDate: true,
      project: { select: { code: true, name: true } },
      vacationBalances: { where: { year: targetYear }, take: 1 },
    },
    orderBy: { hireDate: 'asc' },
  })

  return usersWithoutVacation
}
