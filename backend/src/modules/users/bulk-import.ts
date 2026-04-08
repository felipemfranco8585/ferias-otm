import { Router, Request, Response } from 'express'
import multer from 'multer'
import bcrypt from 'bcryptjs'
import { authMiddleware } from '../../middleware/auth'
import { requireRole } from '../../middleware/roles'
import { prisma } from '../../lib/prisma'

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } })
const router = Router()

function parseCSV(content: string): Record<string, string>[] {
  const lines = content.split('\n').map(l => l.trim()).filter(Boolean)
  if (lines.length < 2) return []
  const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, '').toLowerCase())
  return lines.slice(1).map(line => {
    const values = line.split(',').map(v => v.trim().replace(/^"|"$/g, ''))
    return Object.fromEntries(headers.map((h, i) => [h, values[i] || '']))
  })
}

/**
 * POST /api/users/bulk-import
 * CSV esperado: enterpriseid,email,firstname,lastname,password,role,projectcode,department,position,hiredate,managerid?
 */
router.post('/bulk-import', authMiddleware, requireRole('SUPER_ADMIN'), upload.single('file'), async (req: Request, res: Response) => {
  if (!req.file) {
    res.status(400).json({ error: 'Arquivo CSV obrigatório' })
    return
  }

  const content = req.file.buffer.toString('utf-8')
  const rows = parseCSV(content)

  if (rows.length === 0) {
    res.status(400).json({ error: 'CSV vazio ou sem cabeçalho válido' })
    return
  }

  const projects = await prisma.project.findMany({ select: { id: true, code: true, annualVacationDays: true } })
  const projectByCode = Object.fromEntries(projects.map(p => [p.code.toUpperCase(), p]))

  const results = { created: 0, skipped: 0, errors: [] as string[] }

  for (const row of rows) {
    try {
      const projectCode = (row['projectcode'] || row['project_code'] || row['project'] || '').toUpperCase()
      const project = projectByCode[projectCode]
      if (!project) {
        results.errors.push(`Linha: ${row['enterpriseid']} — Projeto inválido: ${projectCode}`)
        results.skipped++
        continue
      }

      const enterpriseId = row['enterpriseid'] || row['enterprise_id']
      const email = row['email']
      if (!enterpriseId || !email) {
        results.errors.push(`Linha inválida: enterpriseid e email obrigatórios`)
        results.skipped++
        continue
      }

      const existing = await prisma.user.findFirst({
        where: { OR: [{ enterpriseId }, { email }] },
      })
      if (existing) {
        results.skipped++
        continue
      }

      const password = row['password'] || 'Accenture@2026'
      const passwordHash = await bcrypt.hash(password, 10)
      const role = (row['role'] || 'EMPLOYEE').toUpperCase()
      const hireDate = row['hiredate'] || row['hire_date'] ? new Date(row['hiredate'] || row['hire_date']) : new Date()

      const user = await prisma.user.create({
        data: {
          enterpriseId,
          email,
          passwordHash,
          firstName: row['firstname'] || row['first_name'] || enterpriseId,
          lastName: row['lastname'] || row['last_name'] || '',
          role: role as 'EMPLOYEE' | 'MANAGER' | 'SUPER_ADMIN',
          projectId: project.id,
          managerId: row['managerid'] || row['manager_id'] || null,
          department: row['department'] || null,
          position: row['position'] || null,
          hireDate,
          emailVerified: true,  // importados via CSV são considerados verificados
          active: true,
        },
      })

      // Criar saldo de férias
      const currentYear = new Date().getFullYear()
      await prisma.vacationBalance.create({
        data: { userId: user.id, year: currentYear, totalDays: project.annualVacationDays },
      })

      results.created++
    } catch (e) {
      results.errors.push(`Erro ao processar: ${(e as Error).message}`)
      results.skipped++
    }
  }

  res.json({
    message: `Importação concluída: ${results.created} criados, ${results.skipped} ignorados`,
    ...results,
  })
})

export default router
