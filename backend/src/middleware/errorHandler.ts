import { Request, Response, NextFunction } from 'express'
import { ZodError } from 'zod'

export function errorHandler(err: Error, req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Dados inválidos',
      details: err.errors.map(e => ({ field: e.path.join('.'), message: e.message })),
    })
    return
  }

  console.error('[Error]', err.message, err.stack)
  const isDev = process.env.NODE_ENV !== 'production'
  res.status(500).json({ error: isDev ? err.message : 'Erro interno do servidor' })
}
