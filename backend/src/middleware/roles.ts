import { Request, Response, NextFunction } from 'express'

const ROLE_HIERARCHY = ['EMPLOYEE', 'MANAGER', 'ADMIN', 'SUPER_ADMIN']

export function requireRole(minRole: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Não autenticado' })
      return
    }
    const userLevel = ROLE_HIERARCHY.indexOf(req.user.role)
    const requiredLevel = ROLE_HIERARCHY.indexOf(minRole)
    if (userLevel < requiredLevel) {
      res.status(403).json({ error: 'Permissão insuficiente' })
      return
    }
    next()
  }
}
