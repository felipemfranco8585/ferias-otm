import nodemailer from 'nodemailer'

// Fallback: Ethereal (email de testes) se SMTP não configurado
let transporter: nodemailer.Transporter | null = null

async function getTransporter() {
  if (transporter) return transporter

  if (process.env.SMTP_HOST) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    })
  } else {
    // Modo desenvolvimento: Ethereal fake SMTP
    const testAccount = await nodemailer.createTestAccount()
    transporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: { user: testAccount.user, pass: testAccount.pass },
    })
    console.log('📧 Usando Ethereal para emails de teste.')
    console.log(`   Usuário: ${testAccount.user}`)
    console.log(`   Preview: https://ethereal.email`)
  }

  return transporter
}

export async function sendVacationApprovedEmail(to: string, name: string, startDate: string, endDate: string, days: number) {
  const t = await getTransporter()
  const info = await t.sendMail({
    from: process.env.SMTP_FROM || '"Férias OTM - Accenture LATAM" <noreply@accenture.com>',
    to,
    subject: '✅ Suas férias foram aprovadas!',
    html: `
      <div style="font-family: Inter, sans-serif; max-width: 540px; margin: 0 auto; padding: 24px;">
        <div style="background: #4f46e5; padding: 20px 24px; border-radius: 12px; margin-bottom: 24px;">
          <h1 style="color: white; margin: 0; font-size: 20px;">Férias Aprovadas ✅</h1>
        </div>
        <p style="color: #374151;">Olá, <strong>${name}</strong>!</p>
        <p style="color: #374151;">Ótimas notícias! Sua solicitação de férias foi <strong>aprovada</strong>.</p>
        <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 16px; margin: 16px 0;">
          <p style="margin: 0; color: #166534;"><strong>📅 Período:</strong> ${startDate} — ${endDate}</p>
          <p style="margin: 8px 0 0; color: #166534;"><strong>📊 Dias úteis:</strong> ${days} dias</p>
        </div>
        <p style="color: #6b7280; font-size: 14px;">Em caso de dúvidas, entre em contato com seu gestor.</p>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;">
        <p style="color: #9ca3af; font-size: 12px; text-align: center;">Accenture LATAM · Sistema de Férias OTM</p>
      </div>
    `,
  })
  if (process.env.NODE_ENV === 'development') {
    console.log(`📧 Email aprovação enviado → Preview: ${nodemailer.getTestMessageUrl(info)}`)
  }
}

export async function sendVacationRejectedEmail(to: string, name: string, startDate: string, endDate: string, reason?: string) {
  const t = await getTransporter()
  const info = await t.sendMail({
    from: process.env.SMTP_FROM || '"Férias OTM - Accenture LATAM" <noreply@accenture.com>',
    to,
    subject: 'ℹ️ Atualização sobre sua solicitação de férias',
    html: `
      <div style="font-family: Inter, sans-serif; max-width: 540px; margin: 0 auto; padding: 24px;">
        <div style="background: #ef4444; padding: 20px 24px; border-radius: 12px; margin-bottom: 24px;">
          <h1 style="color: white; margin: 0; font-size: 20px;">Solicitação Rejeitada</h1>
        </div>
        <p style="color: #374151;">Olá, <strong>${name}</strong>!</p>
        <p style="color: #374151;">Infelizmente, sua solicitação de férias não pôde ser aprovada neste momento.</p>
        <div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 16px; margin: 16px 0;">
          <p style="margin: 0; color: #991b1b;"><strong>📅 Período solicitado:</strong> ${startDate} — ${endDate}</p>
          ${reason ? `<p style="margin: 8px 0 0; color: #991b1b;"><strong>Motivo:</strong> ${reason}</p>` : ''}
        </div>
        <p style="color: #374151;">Por favor, entre em contato com seu gestor para reagendar suas férias.</p>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;">
        <p style="color: #9ca3af; font-size: 12px; text-align: center;">Accenture LATAM · Sistema de Férias OTM</p>
      </div>
    `,
  })
  if (process.env.NODE_ENV === 'development') {
    console.log(`📧 Email rejeição enviado → Preview: ${nodemailer.getTestMessageUrl(info)}`)
  }
}

export async function sendVacationSubmittedEmail(to: string, managerName: string, employeeName: string, startDate: string, endDate: string, days: number) {
  const t = await getTransporter()
  await t.sendMail({
    from: process.env.SMTP_FROM || '"Férias OTM - Accenture LATAM" <noreply@accenture.com>',
    to,
    subject: `🔔 Nova solicitação de férias — ${employeeName}`,
    html: `
      <div style="font-family: Inter, sans-serif; max-width: 540px; margin: 0 auto; padding: 24px;">
        <div style="background: #f59e0b; padding: 20px 24px; border-radius: 12px; margin-bottom: 24px;">
          <h1 style="color: white; margin: 0; font-size: 20px;">Nova Solicitação de Férias 🔔</h1>
        </div>
        <p style="color: #374151;">Olá, <strong>${managerName}</strong>!</p>
        <p style="color: #374151;"><strong>${employeeName}</strong> solicitou férias e aguarda sua aprovação.</p>
        <div style="background: #fffbeb; border: 1px solid #fde68a; border-radius: 8px; padding: 16px; margin: 16px 0;">
          <p style="margin: 0; color: #92400e;"><strong>📅 Período:</strong> ${startDate} — ${endDate}</p>
          <p style="margin: 8px 0 0; color: #92400e;"><strong>📊 Dias úteis:</strong> ${days} dias</p>
        </div>
        <p style="color: #374151;">Acesse o sistema para aprovar ou rejeitar a solicitação.</p>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;">
        <p style="color: #9ca3af; font-size: 12px; text-align: center;">Accenture LATAM · Sistema de Férias OTM</p>
      </div>
    `,
  })
}

export async function sendEmailVerification(to: string, name: string, verifyUrl: string) {
  const t = await getTransporter()
  const info = await t.sendMail({
    from: process.env.SMTP_FROM || '"Férias OTM - Accenture LATAM" <noreply@accenture.com>',
    to,
    subject: '✉️ Confirme seu email — Férias OTM',
    html: `
      <div style="font-family: Inter, sans-serif; max-width: 540px; margin: 0 auto; padding: 24px;">
        <div style="background: #4f46e5; padding: 20px 24px; border-radius: 12px; margin-bottom: 24px;">
          <h1 style="color: white; margin: 0; font-size: 20px;">Bem-vindo ao Férias OTM! ✉️</h1>
        </div>
        <p style="color: #374151;">Olá, <strong>${name}</strong>!</p>
        <p style="color: #374151;">Seu cadastro foi realizado. Clique no botão abaixo para verificar seu email e ativar sua conta.</p>
        <div style="text-align: center; margin: 28px 0;">
          <a href="${verifyUrl}" style="background: #4f46e5; color: white; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; display: inline-block;">
            ✅ Verificar Email
          </a>
        </div>
        <p style="color: #6b7280; font-size: 13px;">Este link expira em 24 horas. Se você não realizou este cadastro, ignore este email.</p>
        <p style="color: #9ca3af; font-size: 11px; margin-top: 4px;">Link: ${verifyUrl}</p>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;">
        <p style="color: #9ca3af; font-size: 12px; text-align: center;">Accenture LATAM · Sistema de Férias OTM</p>
      </div>
    `,
  })
  if (process.env.NODE_ENV === 'development') {
    console.log(`📧 Email verificação → Preview: ${nodemailer.getTestMessageUrl(info)}`)
  }
}
