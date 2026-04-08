import { Router, Request, Response } from 'express'
import { authMiddleware } from '../../middleware/auth'
import { requireRole } from '../../middleware/roles'
import { getDashboardStats, getVacationReport, getBalanceReport, getAtRiskReport } from './reports.service'

const router = Router()

// GET /api/reports/dashboard
router.get('/dashboard', authMiddleware, async (req: Request, res: Response) => {
  const stats = await getDashboardStats(req.user!.role, req.user!.userId, req.user!.projectId ?? '')
  res.json(stats)
})

// GET /api/reports/vacations
router.get('/vacations', authMiddleware, requireRole('MANAGER'), async (req: Request, res: Response) => {
  const report = await getVacationReport(req.query as Record<string, string>)
  res.json(report)
})

// GET /api/reports/balances
router.get('/balances', authMiddleware, requireRole('MANAGER'), async (req: Request, res: Response) => {
  const report = await getBalanceReport({
    projectId: req.query.projectId as string,
    year: req.query.year ? Number(req.query.year) : undefined,
  })
  res.json(report)
})

// GET /api/reports/at-risk
router.get('/at-risk', authMiddleware, requireRole('MANAGER'), async (req: Request, res: Response) => {
  const report = await getAtRiskReport(
    req.query.year ? Number(req.query.year) : undefined,
    req.query.projectId as string | undefined,
  )
  res.json(report)
})

export default router
