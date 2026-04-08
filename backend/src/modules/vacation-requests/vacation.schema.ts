import { z } from 'zod'

export const createVacationSchema = z.object({
  startDate: z.string().transform(v => new Date(v)),
  endDate: z.string().transform(v => new Date(v)),
  type: z.enum(['ANNUAL', 'FRACTIONAL', 'COLLECTIVE', 'UNPAID']).default('ANNUAL'),
  year: z.number().int().optional(),
  reason: z.string().optional(),
}).refine(d => d.endDate >= d.startDate, {
  message: 'Data final deve ser maior ou igual à data inicial',
  path: ['endDate'],
})

export const reviewVacationSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
  comment: z.string().optional(),
  rejectionReason: z.string().optional(),
})

export const listVacationsSchema = z.object({
  page: z.coerce.number().default(1),
  pageSize: z.coerce.number().default(20),
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']).optional(),
  year: z.coerce.number().optional(),
  employeeId: z.string().optional(),
  projectId: z.string().optional(),
  startFrom: z.string().optional(),
  startTo: z.string().optional(),
})
