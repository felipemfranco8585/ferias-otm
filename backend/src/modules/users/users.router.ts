import { Router, Request, Response } from 'express'
import { authMiddleware } from '../../middleware/auth'
import { requireRole } from '../../middleware/roles'
import {
  listUsers, getUserById, createUser, updateUser,
  activateUser, toggleUserActive, resetUserPassword, getTeamByManager, deleteUser, setInitialPassword,
  requestDeletion, cancelDeletion,
} from './users.service'
import { createUserSchema, updateUserSchema, listUsersSchema } from './users.schema'

const router = Router()

// GET /api/users - listar (admin ou superior)
router.get('/', authMiddleware, requireRole('ADMIN'), async (req: Request, res: Response) => {
  const params = listUsersSchema.parse(req.query)
  const result = await listUsers(params)
  res.json(result)
})

// GET /api/users/me - perfil próprio
router.get('/me', authMiddleware, async (req: Request, res: Response) => {
  const user = await getUserById(req.user!.userId)
  res.json(user)
})

// PATCH /api/users/me/set-password - definir senha no primeiro acesso
router.patch('/me/set-password', authMiddleware, async (req: Request, res: Response) => {
  const { newPassword } = req.body
  if (!newPassword || newPassword.length < 8) {
    res.status(400).json({ error: 'Senha deve ter ao menos 8 caracteres' })
    return
  }
  await setInitialPassword(req.user!.userId, newPassword)
  res.json({ message: 'Senha definida com sucesso' })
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

// PATCH /api/users/:id/activate - sempre ativa (admin ou superior)
router.patch('/:id/activate', authMiddleware, requireRole('ADMIN'), async (req: Request, res: Response) => {
  const user = await activateUser(req.params.id)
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

// POST /api/users/:id/request-deletion - solicitar exclusão (ADMIN → aguarda aprovação do Admin LATAM)
router.post('/:id/request-deletion', authMiddleware, requireRole('ADMIN'), async (req: Request, res: Response) => {
  if (req.params.id === req.user!.userId) {
    res.status(400).json({ error: 'Não é possível solicitar exclusão da sua própria conta' })
    return
  }
  const user = await requestDeletion(req.params.id)
  res.json(user)
})

// POST /api/users/:id/cancel-deletion - cancelar solicitação de exclusão (SUPER_ADMIN)
router.post('/:id/cancel-deletion', authMiddleware, requireRole('SUPER_ADMIN'), async (req: Request, res: Response) => {
  const user = await cancelDeletion(req.params.id)
  res.json(user)
})

// DELETE /api/users/:id - excluir usuário (admin)
router.delete('/:id', authMiddleware, requireRole('SUPER_ADMIN'), async (req: Request, res: Response) => {
  // Impede que o admin exclua a si mesmo
  if (req.params.id === req.user!.userId) {
    res.status(400).json({ error: 'Não é possível excluir sua própria conta' })
    return
  }
  await deleteUser(req.params.id)
  res.status(204).send()
})

export default router
