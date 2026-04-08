import { Router, Request, Response } from 'express'
import { loginSchema, refreshSchema } from './auth.schema'
import { loginUser, refreshAccessToken } from './auth.service'
import { generateMfaSecret, confirmMfaSetup, verifyMfaToken, isMfaEnabled, disableMfa } from './mfa.service'
import { registerEmployee, verifyEmail, resendVerification, getPublicManagers, getPublicProjects } from './register.service'
import { getGraphUserAndManager } from '../../lib/graph'
import { prisma } from '../../lib/prisma'
import { authMiddleware } from '../../middleware/auth'
import { requireRole } from '../../middleware/roles'

const router = Router()

// POST /api/auth/login
router.post('/login', async (req: Request, res: Response) => {
  const body = loginSchema.parse(req.body)
  const result = await loginUser(body.enterpriseId, body.password)

  // Para SUPER_ADMIN: verificar se MFA está habilitado e se token foi fornecido
  if (result.user.role === 'SUPER_ADMIN') {
    const mfaEnabled = await isMfaEnabled(result.user.id)
    if (mfaEnabled) {
      const mfaToken = req.body.mfaToken as string | undefined
      if (!mfaToken) {
        // Retornar sinal de que MFA é necessário (sem accessToken)
        res.json({ requiresMfa: true, userId: result.user.id })
        return
      }
      const valid = await verifyMfaToken(result.user.id, mfaToken)
      if (!valid) {
        res.status(401).json({ error: 'Código MFA inválido' })
        return
      }
    }
  }

  res.json(result)
})

// POST /api/auth/login/mfa - passo 2 do login para admin
router.post('/login/mfa', async (req: Request, res: Response) => {
  const { userId, mfaToken } = req.body
  if (!userId || !mfaToken) {
    res.status(400).json({ error: 'userId e mfaToken obrigatórios' })
    return
  }

  const valid = await verifyMfaToken(userId, mfaToken)
  if (!valid) {
    res.status(401).json({ error: 'Código MFA inválido' })
    return
  }

  // Buscar usuário e gerar tokens
  const { prisma } = await import('../../lib/prisma')
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { project: { select: { code: true, name: true } } },
  })
  if (!user || !user.active) {
    res.status(401).json({ error: 'Usuário não encontrado' })
    return
  }

  const jwt = await import('jsonwebtoken')
  const accessToken = jwt.default.sign(
    { userId: user.id, role: user.role, projectId: user.projectId, managerId: user.managerId },
    process.env.JWT_SECRET!,
    { expiresIn: process.env.JWT_EXPIRES_IN || '15m' }
  )
  const refreshToken = jwt.default.sign(
    { userId: user.id },
    process.env.REFRESH_TOKEN_SECRET!,
    { expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '7d' }
  )

  res.json({
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      enterpriseId: user.enterpriseId,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      project: user.project,
      managerId: user.managerId,
    },
  })
})

// POST /api/auth/refresh
router.post('/refresh', async (req: Request, res: Response) => {
  const body = refreshSchema.parse(req.body)
  const result = await refreshAccessToken(body.refreshToken)
  res.json(result)
})

router.post('/logout', (_req: Request, res: Response) => {
  res.json({ message: 'Logout realizado com sucesso' })
})

// ── Rotas públicas de cadastro e verificação ──────────────────

// GET /api/auth/projects - projetos disponíveis (público)
router.get('/projects', async (_req: Request, res: Response) => {
  const projects = await getPublicProjects()
  res.json(projects)
})

// GET /api/auth/graph-lookup?email=... - busca gestor no Azure AD / Teams
router.get('/graph-lookup', async (req: Request, res: Response) => {
  const email = req.query.email as string
  if (!email || !email.includes('@')) {
    res.status(400).json({ error: 'Email inválido' }); return
  }

  if (!process.env.AZURE_TENANT_ID) {
    res.json({ configured: false }); return
  }

  try {
    const { user, manager } = await getGraphUserAndManager(email)
    if (!user) {
      res.json({ configured: true, found: false }); return
    }

    // Tenta encontrar o gestor já cadastrado no sistema pelo email
    let systemManager = null
    if (manager?.mail) {
      systemManager = await prisma.user.findFirst({
        where: { email: { equals: manager.mail, mode: 'insensitive' }, role: 'MANAGER', active: true },
        select: { id: true, firstName: true, lastName: true, enterpriseId: true },
      })
    }

    res.json({
      configured: true,
      found: true,
      user: { displayName: user.displayName, jobTitle: user.jobTitle, department: user.department },
      manager: manager ? { displayName: manager.displayName, mail: manager.mail, jobTitle: manager.jobTitle } : null,
      systemManager,
    })
  } catch (e) {
    res.json({ configured: true, found: false, error: (e as Error).message })
  }
})

// GET /api/auth/managers/:projectId - gestores de um projeto (público)
router.get('/managers/:projectId', async (req: Request, res: Response) => {
  const managers = await getPublicManagers(req.params.projectId)
  res.json(managers)
})

// POST /api/auth/register - auto-cadastro de funcionário
router.post('/register', async (req: Request, res: Response) => {
  try {
    const result = await registerEmployee(req.body)
    res.status(201).json(result)
  } catch (e) {
    res.status(400).json({ error: (e as Error).message || 'Erro ao realizar cadastro' })
  }
})

// GET /api/auth/verify-email?token=xxx - verificar email
router.get('/verify-email', async (req: Request, res: Response) => {
  const token = req.query.token as string
  if (!token) { res.status(400).json({ error: 'Token obrigatório' }); return }
  const result = await verifyEmail(token)
  res.json(result)
})

// POST /api/auth/resend-verification - reenviar email de verificação
router.post('/resend-verification', async (req: Request, res: Response) => {
  const { email } = req.body
  if (!email) { res.status(400).json({ error: 'Email obrigatório' }); return }
  const result = await resendVerification(email)
  res.json(result)
})

// GET /api/auth/mfa/status - verifica se MFA está habilitado para o usuário atual
router.get('/mfa/status', authMiddleware, requireRole('SUPER_ADMIN'), async (req: Request, res: Response) => {
  const enabled = await isMfaEnabled(req.user!.userId)
  res.json({ enabled })
})

// MFA endpoints (apenas SUPER_ADMIN)
router.post('/mfa/setup', authMiddleware, requireRole('SUPER_ADMIN'), async (req: Request, res: Response) => {
  const result = await generateMfaSecret(req.user!.userId)
  res.json(result)
})

router.post('/mfa/confirm', authMiddleware, requireRole('SUPER_ADMIN'), async (req: Request, res: Response) => {
  const { token } = req.body
  if (!token) { res.status(400).json({ error: 'Token obrigatório' }); return }
  await confirmMfaSetup(req.user!.userId, token)
  res.json({ message: 'MFA ativado com sucesso!' })
})

router.delete('/mfa', authMiddleware, requireRole('SUPER_ADMIN'), async (req: Request, res: Response) => {
  await disableMfa(req.user!.userId)
  res.json({ message: 'MFA desativado' })
})

export default router
