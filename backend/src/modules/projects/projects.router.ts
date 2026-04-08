import { Router, Request, Response } from 'express'
import { authMiddleware } from '../../middleware/auth'
import { requireRole } from '../../middleware/roles'
import { prisma } from '../../lib/prisma'

const router = Router()

// GET /api/projects - listar projetos (all=true mostra inativos também)
router.get('/', authMiddleware, async (req: Request, res: Response) => {
  const showAll = req.query.all === 'true'
  const projects = await prisma.project.findMany({
    where: showAll ? {} : { active: true },
    orderBy: { name: 'asc' },
    include: {
      _count: { select: { users: true } },
      publicHolidays: {
        where: { date: { gte: new Date(new Date().getFullYear(), 0, 1) } },
        orderBy: { date: 'asc' },
      },
    },
  })
  res.json(projects)
})

// GET /api/projects/:id
router.get('/:id', authMiddleware, async (req: Request, res: Response) => {
  const project = await prisma.project.findUnique({
    where: { id: req.params.id },
    include: {
      _count: { select: { users: true } },
      publicHolidays: { orderBy: { date: 'asc' } },
    },
  })
  if (!project) { res.status(404).json({ error: 'Projeto não encontrado' }); return }
  res.json(project)
})

// POST /api/projects - criar projeto
router.post('/', authMiddleware, requireRole('SUPER_ADMIN'), async (req: Request, res: Response) => {
  const project = await prisma.project.create({ data: req.body })
  res.status(201).json(project)
})

// PATCH /api/projects/:id - atualizar projeto
router.patch('/:id', authMiddleware, requireRole('SUPER_ADMIN'), async (req: Request, res: Response) => {
  const project = await prisma.project.update({
    where: { id: req.params.id },
    data: req.body,
  })
  res.json(project)
})

// POST /api/projects/:id/holidays - adicionar feriado
router.post('/:id/holidays', authMiddleware, requireRole('SUPER_ADMIN'), async (req: Request, res: Response) => {
  const { date, name, isNational, recurring } = req.body
  const holiday = await prisma.publicHoliday.create({
    data: { projectId: req.params.id, date: new Date(date), name, isNational, recurring },
  })
  res.status(201).json(holiday)
})

// DELETE /api/projects/holidays/:id - remover feriado
router.delete('/holidays/:id', authMiddleware, requireRole('SUPER_ADMIN'), async (req: Request, res: Response) => {
  await prisma.publicHoliday.delete({ where: { id: req.params.id } })
  res.json({ success: true })
})

export default router
