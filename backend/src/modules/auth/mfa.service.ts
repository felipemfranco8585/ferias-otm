import { authenticator } from 'otplib'
import QRCode from 'qrcode'
import { prisma } from '../../lib/prisma'

const APP_NAME = 'Ferias OTM Accenture'

export async function generateMfaSecret(userId: string): Promise<{ secret: string; qrCodeUrl: string; otpAuthUrl: string }> {
  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user) throw new Error('Usuário não encontrado')

  const secret = authenticator.generateSecret()
  const otpAuthUrl = authenticator.keyuri(user.email, APP_NAME, secret)
  const qrCodeUrl = await QRCode.toDataURL(otpAuthUrl)

  // Guardar secret temporário (não ativado ainda - confirmar com código)
  await prisma.systemConfig.upsert({
    where: { key: `mfa_pending_${userId}` },
    update: { value: secret },
    create: { key: `mfa_pending_${userId}`, value: secret },
  })

  return { secret, qrCodeUrl, otpAuthUrl }
}

export async function confirmMfaSetup(userId: string, token: string): Promise<void> {
  const pendingConfig = await prisma.systemConfig.findUnique({
    where: { key: `mfa_pending_${userId}` },
  })
  if (!pendingConfig) throw new Error('Nenhuma configuração MFA pendente')

  const isValid = authenticator.verify({ token, secret: pendingConfig.value })
  if (!isValid) throw new Error('Código MFA inválido')

  // Ativar MFA: salvar secret definitivo e remover pendente
  await prisma.$transaction([
    prisma.systemConfig.upsert({
      where: { key: `mfa_secret_${userId}` },
      update: { value: pendingConfig.value },
      create: { key: `mfa_secret_${userId}`, value: pendingConfig.value },
    }),
    prisma.systemConfig.upsert({
      where: { key: `mfa_enabled_${userId}` },
      update: { value: 'true' },
      create: { key: `mfa_enabled_${userId}`, value: 'true' },
    }),
    prisma.systemConfig.delete({ where: { key: `mfa_pending_${userId}` } }),
  ])
}

export async function verifyMfaToken(userId: string, token: string): Promise<boolean> {
  const secretConfig = await prisma.systemConfig.findUnique({
    where: { key: `mfa_secret_${userId}` },
  })
  if (!secretConfig) return true // MFA não configurado, permitir

  return authenticator.verify({ token, secret: secretConfig.value })
}

export async function isMfaEnabled(userId: string): Promise<boolean> {
  const cfg = await prisma.systemConfig.findUnique({ where: { key: `mfa_enabled_${userId}` } })
  return cfg?.value === 'true'
}

export async function disableMfa(userId: string): Promise<void> {
  await prisma.systemConfig.deleteMany({
    where: { key: { in: [`mfa_secret_${userId}`, `mfa_enabled_${userId}`, `mfa_pending_${userId}`] } },
  })
}
