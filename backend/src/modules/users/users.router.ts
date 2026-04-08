import { Router, Request, Response } from 'express'
import { authMiddleware } from '../../middleware/auth'
import { requireRole } from '../../middleware/roles'
import {
  listUsers, getUserById, createUser, updateUser,
  toggleUserActive, resetUserPassword, getTeamByManager,
} from './users.service'
import { createUserSchema, updateUserSchema, listUsersSchema } from './users.schema'

const router = Router()

// GET /api/users - listar (admin)
router.get('/', authMiddleware, requireRole('SUPER_ADMIN'), async (req: Request, res: Response) => {
  const params = listUsersSchema.parse(req.query)
  const result = await listUsers(params)
  res.json(result)
})

// GET /api/users/me - perfil próprio
router.get('/me', authMiddleware, async (req: Request, res: Response) => {
  const user = await getUserById(req.user!.userId)
  res.json(user)
})

// GET /api/users/team - equipe do gestor
router.get('/team', authMiddleware, requireRole('MANAGER'), async (req: Request, res: Response) => {
  const team = await getTeamByManager(req.user!.userId)
  res.json(team)
})

// GET /api/users/:id
router.get('/:id', authMiddleware, async (req: Request, res: Response) => {
  const user = req.user!
  // Funcionário só pode ver seus próprios dados; gestor pode ver equipe; admin pode ver todos
  if (user.role === 'EMPLOYEE' && req.params.id !== user.userId) {
    res.status(403).json({ error: 'Acesso negado' })
    return
  }
  const result = await getUserById(req.params.id)
  res.json(result)
})

// POST /api/users - criar usuário (admin)
router.post('/', authMiddleware, requireRole('SUPER_ADMIN'), async (req: Request, res: Response) => {
  const data = createUserSchema.parse(req.body)
  const user = await createUser(data)
  res.status(201).json(user)
})

// PATCH /api/users/:id - atualizar
router.patch('/:id', authMiddleware, requireRole('MANAGER'), async (req: Request, res: Response) => {
  const data = updateUserSchema.parse(req.body)
  const user = await updateUser(req.params.id, data)
  res.json(user)
})

// PATCH /api/users/:id/toggle-active - ativar/desativar (admin)
router.patch('/:id/toggle-active', authMiddleware, requireRole('SUPER_ADMIN'), async (req: Request, res: Response) => {
  const user = await toggleUserActive(req.params.id)
  res.json(user)
})

// PATCH /api/users/:id/reset-password - resetar senha (admin)
router.patch('/:id/reset-password', authMiddleware, requireRole('SUPER_ADMIN'), async (req: Request, res: Response) => {
  const { newPassword } = req.body
  if (!newPassword || newPassword.length < 8) {
    res.status(400).json({ error: 'Senha deve ter ao menos 8 caracteres' })
    return
  }
  await resetUserPassword(req.params.id, newPassword)
  res.json({ message: 'Senha redefinida com sucesso' })
})

export default router
