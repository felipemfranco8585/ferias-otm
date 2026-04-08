import 'express-async-errors'
import express from 'express'
import cors from 'cors'
import path from 'path'
import fs from 'fs'
import authRouter from './modules/auth/auth.router'
import usersRouter from './modules/users/users.router'
import bulkImportRouter from './modules/users/bulk-import'
import vacationsRouter from './modules/vacation-requests/vacation.router'
import reportsRouter from './modules/reports/reports.router'
import projectsRouter from './modules/projects/projects.router'
import { errorHandler } from './middleware/errorHandler'

const app = express()

const isProd = process.env.NODE_ENV === 'production'
app.use(cors({
  origin: isProd ? true : ['http://localhost:5173', 'http://localhost:3000'],
  credentials: true,
}))
app.use(express.json())

// Em produção, serve o frontend buildado
if (isProd) {
  const frontendDist = path.join(__dirname, '..', '..', 'frontend', 'dist')
  if (fs.existsSync(frontendDist)) {
    app.use(express.static(frontendDist))
  }
}

app.get('/api/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }))

app.use('/api/auth', authRouter)
app.use('/api/users', usersRouter)
app.use('/api/users', bulkImportRouter)
app.use('/api/vacations', vacationsRouter)
app.use('/api/reports', reportsRouter)
app.use('/api/projects', projectsRouter)

app.use(errorHandler)

// SPA fallback: qualquer rota não-API retorna o index.html
if (isProd) {
  const frontendDist = path.join(__dirname, '..', '..', 'frontend', 'dist')
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(path.join(frontendDist, 'index.html'))
  })
}

export default app
