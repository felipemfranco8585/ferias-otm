import { z } from 'zod'

export const loginSchema = z.object({
  enterpriseId: z.string().min(1, 'ID corporativo obrigatório'),
  password: z.string().min(1, 'Senha obrigatória'),
})

export const refreshSchema = z.object({
  refreshToken: z.string().min(1),
})

export type LoginInput = z.infer<typeof loginSchema>
