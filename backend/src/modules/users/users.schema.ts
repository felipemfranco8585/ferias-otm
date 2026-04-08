import { z } from 'zod'

export const createUserSchema = z.object({
  enterpriseId: z.string().min(3),
  email: z.string().email(),
  password: z.string().min(8),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  role: z.enum(['EMPLOYEE', 'MANAGER', 'SUPER_ADMIN']).default('EMPLOYEE'),
  projectId: z.string(),
  managerId: z.string().optional(),
  department: z.string().optional(),
  costCenter: z.string().optional(),
  position: z.string().optional(),
  hireDate: z.string().transform(v => new Date(v)),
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
  role: z.enum(['EMPLOYEE', 'MANAGER', 'SUPER_ADMIN']).optional(),
  managerId: z.string().optional(),
  search: z.string().optional(),
  active: z.coerce.boolean().optional(),
})
