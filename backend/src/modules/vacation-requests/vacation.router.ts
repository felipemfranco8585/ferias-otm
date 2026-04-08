import { Router, Request, Response } from 'express'
import { authMiddleware } from '../../middleware/auth'
import { requireRole } from '../../middleware/roles'
import {
  createVacationRequest, reviewVacationRequest, cancelVacationRequest,
  listVacationRequests, getVacationBalance, getPendingForManager,
  getTeamCalendar,
} from './vacation.service'
import { createVacationSchema, reviewVacationSchema, listVacationsSchema } from './vacation.schema'

const router = Router()

// GET /api/vacations - listar solicitações
router.get('/', authMiddleware, async (req: Request, res: Response) => {
  const params = listVacationsSchema.parse(req.query)
  const result = await listVacationRequests(req.user!.userId, req.user!.role, params)
  res.json(result)
})

// GET /api/vacations/balance - saldo do usuário logado
router.get('/balance', authMiddleware, async (req: Request, res: Response) => {
  const year = req.query.year ? Number(req.query.year) : undefined
  const balance = await getVacationBalance(req.user!.userId, year)
  res.json(balance)
})

// GET /api/vacations/balance/:userId - saldo de outro usuário (gestor/admin)
router.get('/balance/:userId', authMiddleware, requireRole('MANAGER'), async (req: Request, res: Response) => {
  const year = req.query.year ? Number(req.query.year) : undefined
  const balance = await getVacationBalance(req.params.userId, year)
  res.json(balance)
})

// GET /api/vacations/pending - pendentes para o gestor/admin aprovar
router.get('/pending', authMiddleware, requireRole('MANAGER'), async (req: Request, res: Response) => {
  const pending = await getPendingForManager(req.user!.userId, req.user!.role)
  res.json(pending)
})

// GET /api/vacations/calendar - calendário da equipe
router.get('/calendar', authMiddleware, requireRole('MANAGER'), async (req: Request, res: Response) => {
  const year = Number(req.query.year) || new Date().getFullYear()
  const month = req.query.month ? Number(req.query.month) : undefined
  const calendar = await getTeamCalendar(req.user!.userId, year, month)
  res.json(calendar)
})

// POST /api/vacations - criar solicitação
router.post('/', authMiddleware, async (req: Request, res: Response) => {
  const data = createVacationSchema.parse(req.body)
  const request = await createVacationRequest(req.user!.userId, data)
  res.status(201).json(request)
})

// PATCH /api/vacations/:id/review - aprovar/rejeitar
router.patch('/:id/review', authMiddleware, requireRole('MANAGER'), async (req: Request, res: Response) => {
  const data = reviewVacationSchema.parse(req.body)
  const request = await reviewVacationRequest(req.params.id, req.user!.userId, req.user!.role, data)
  res.json(request)
})

// PATCH /api/vacations/:id/cancel - cancelar
router.patch('/:id/cancel', authMiddleware, async (req: Request, res: Response) => {
  const result = await cancelVacationRequest(req.params.id, req.user!.userId)
  res.json(result)
})

export default router
