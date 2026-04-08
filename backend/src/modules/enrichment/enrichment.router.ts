import { Router, Request, Response } from 'express'
import multer from 'multer'
import { authMiddleware } from '../../middleware/auth'
import { requireRole } from '../../middleware/roles'
import { prisma } from '../../lib/prisma'

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } })
const router = Router()

function parseCSV(content: string): Record<string, string>[] {
  const lines = content.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'))
  if (lines.length < 2) return []
  const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, '').toLowerCase())
  return lines.slice(1).map(line => {
    const values = line.split(',').map(v => v.trim().replace(/^"|"$/g, ''))
    return Object.fromEntries(headers.map((h, i) => [h, values[i] || '']))
  })
}

/**
 * POST /api/enrichment/vacation-balances
 * CSV: email,year,totalDays,usedDays,carriedOverDays
 */
router.post('/vacation-balances', authMiddleware, requireRole('ADMIN'), upload.single('file'), async (req: Request, res: Response) => {
  if (!req.file) { res.status(400).json({ error: 'Arquivo CSV obrigatório' }); return }

  const rows = parseCSV(req.file.buffer.toString('utf-8'))
  if (rows.length === 0) { res.status(400).json({ error: 'CSV vazio ou sem cabeçalho válido' }); return }

  const results = { created: 0, updated: 0, skipped: 0, errors: [] as string[] }

  for (const row of rows) {
    try {
      const email = row['email']
      const year = parseInt(row['year'] || String(new Date().getFullYear()))
      const totalDays = parseInt(row['totaldays'] || row['total_days'] || '30')
      const usedDays = parseInt(row['useddays'] || row['used_days'] || '0')
      const carriedOverDays = parseInt(row['carriedoverdays'] || row['carried_over_days'] || '0')

      if (!email) { results.errors.push('Email obrigatório'); results.skipped++; continue }

      const user = await prisma.user.findUnique({ where: { email } })
      if (!user) { results.errors.push(`Usuário não encontrado: ${email}`); results.skipped++; continue }

      const existing = await prisma.vacationBalance.findUnique({
        where: { userId_year: { userId: user.id, year } }
      })

      if (existing) {
        await prisma.vacationBalance.update({
          where: { userId_year: { userId: user.id, year } },
          data: { totalDays, usedDays, carriedOverDays },
        })
        results.updated++
      } else {
        await prisma.vacationBalance.create({
          data: { userId: user.id, year, totalDays, usedDays, carriedOverDays },
        })
        results.created++
      }
    } catch (e) {
      results.errors.push(`Erro: ${(e as Error).message}`)
      results.skipped++
    }
  }

  res.json({
    message: `Saldos: ${results.created} criados, ${results.updated} atualizados, ${results.skipped} ignorados`,
    ...results,
  })
})

/**
 * POST /api/enrichment/holidays
 * CSV: projectcode,date,name,isNational,recurring
 */
router.post('/holidays', authMiddleware, requireRole('ADMIN'), upload.single('file'), async (req: Request, res: Response) => {
  if (!req.file) { res.status(400).json({ error: 'Arquivo CSV obrigatório' }); return }

  const rows = parseCSV(req.file.buffer.toString('utf-8'))
  if (rows.length === 0) { res.status(400).json({ error: 'CSV vazio ou sem cabeçalho válido' }); return }

  const projects = await prisma.project.findMany({ select: { id: true, code: true } })
  const projectByCode = Object.fromEntries(projects.map(p => [p.code.toUpperCase(), p]))

  const results = { created: 0, skipped: 0, errors: [] as string[] }

  for (const row of rows) {
    try {
      const projectCode = (row['projectcode'] || row['project_code'] || '').toUpperCase()
      const project = projectByCode[projectCode]
      if (!project) { results.errors.push(`Projeto inválido: ${projectCode}`); results.skipped++; continue }

      const dateStr = row['date']
      if (!dateStr) { results.errors.push('Data obrigatória'); results.skipped++; continue }

      const name = row['name'] || row['nome'] || 'Feriado'
      const isNational = (row['isnational'] || row['is_national'] || 'true').toLowerCase() !== 'false'
      const recurring = (row['recurring'] || 'true').toLowerCase() !== 'false'

      const date = new Date(dateStr)
      if (isNaN(date.getTime())) { results.errors.push(`Data inválida: ${dateStr}`); results.skipped++; continue }

      // Evitar duplicatas: mesmo projeto + mesma data
      const existing = await prisma.publicHoliday.findFirst({
        where: { projectId: project.id, date }
      })
      if (existing) { results.skipped++; continue }

      await prisma.publicHoliday.create({
        data: { projectId: project.id, date, name, isNational, recurring }
      })
      results.created++
    } catch (e) {
      results.errors.push(`Erro: ${(e as Error).message}`)
      results.skipped++
    }
  }

  res.json({
    message: `Feriados: ${results.created} criados, ${results.skipped} ignorados`,
    ...results,
  })
})

/**
 * POST /api/enrichment/projects
 * CSV: name,code,country,timezone,annualVacationDays,allowFractional,minFractionDays,maxFractions
 */
router.post('/projects', authMiddleware, requireRole('SUPER_ADMIN'), upload.single('file'), async (req: Request, res: Response) => {
  if (!req.file) { res.status(400).json({ error: 'Arquivo CSV obrigatório' }); return }

  const rows = parseCSV(req.file.buffer.toString('utf-8'))
  if (rows.length === 0) { res.status(400).json({ error: 'CSV vazio ou sem cabeçalho válido' }); return }

  const results = { created: 0, updated: 0, skipped: 0, errors: [] as string[] }

  for (const row of rows) {
    try {
      const code = (row['code'] || row['codigo'] || '').toUpperCase()
      const name = row['name'] || row['nome']
      if (!code || !name) { results.errors.push('code e name obrigatórios'); results.skipped++; continue }

      const data = {
        name,
        country: (row['country'] || row['pais'] || 'BR').toUpperCase(),
        timezone: row['timezone'] || 'America/Sao_Paulo',
        annualVacationDays: parseInt(row['annualvacationdays'] || row['annual_vacation_days'] || '30'),
        allowFractional: (row['allowfractional'] || 'true').toLowerCase() !== 'false',
        minFractionDays: parseInt(row['minfractionaldays'] || '14'),
        maxFractions: parseInt(row['maxfractions'] || '3'),
      }

      const existing = await prisma.project.findUnique({ where: { code } })
      if (existing) {
        await prisma.project.update({ where: { code }, data })
        results.updated++
      } else {
        await prisma.project.create({ data: { ...data, code } })
        results.created++
      }
    } catch (e) {
      results.errors.push(`Erro: ${(e as Error).message}`)
      results.skipped++
    }
  }

  res.json({
    message: `Projetos: ${results.created} criados, ${results.updated} atualizados, ${results.skipped} ignorados`,
    ...results,
  })
})

export default router
