import { z } from 'zod'

export const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().optional().transform(v => v || ''),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  role: z.enum(['EMPLOYEE', 'MANAGER', 'ADMIN', 'SUPER_ADMIN']).default('EMPLOYEE'),
  projectId: z.string().optional().nullable().transform(v => v || null),
  managerId: z.string().optional().nullable().transform(v => v || null),
  department: z.string().optional().transform(v => v || undefined),
  position: z.string().optional().transform(v => v || undefined),
  hireDate: z.string().optional().transform(v => v ? new Date(v) : new Date()),
})

export const updateUserSchema = createUserSchema.partial().omit({ password: true })

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
})

export const listUsersSchema = z.object({
  page: z.coerce.number().default(1),
  pageSize: z.coerce.number().default(20),
  projectId: z.string().optional(),
  role: z.enum(['EMPLOYEE', 'MANAGER', 'ADMIN', 'SUPER_ADMIN']).optional(),
  managerId: z.string().optional(),
  search: z.string().optional(),
  active: z.string().optional().transform(v => v === undefined ? undefined : v === 'true' || v === '1'),
  pendingDeletion: z.string().optional().transform(v => v === undefined ? undefined : v === 'true' || v === '1'),
})
