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
import enrichmentRouter from './modules/enrichment/enrichment.router'
import { errorHandler } from './middleware/errorHandler'

const app = express()

const isProd = process.env.NODE_ENV === 'production'
const allowedOrigins = isProd
  ? [
      process.env.FRONTEND_URL,
      /\.vercel\.app$/,
      /\.sharepoint\.com$/,
      /\.office\.com$/,
      /\.microsoft\.com$/,
    ].filter(Boolean)
  : ['http://localhost:5173', 'http://localhost:3000']

app.use(cors({
  origin: (origin, cb) => {
    if (!origin) return cb(null, true) // Postman / server-to-server
    if (!isProd) return cb(null, true)
    const allowed = (allowedOrigins as (string | RegExp)[]).some(o =>
      typeof o === 'string' ? o === origin : o.test(origin)
    )
    cb(allowed ? null : new Error('CORS'), allowed)
  },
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
app.use('/api/enrichment', enrichmentRouter)

app.use(errorHandler)

// SPA fallback: qualquer rota não-API retorna o index.html
if (isProd) {
  const frontendDist = path.join(__dirname, '..', '..', 'frontend', 'dist')
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(path.join(frontendDist, 'index.html'))
  })
}

export default app
