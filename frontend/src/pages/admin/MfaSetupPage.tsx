import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Shield, CheckCircle2, Copy } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { toast } from '@/components/shared/Toast'
import api from '@/api/client'

type Step = 'intro' | 'qr' | 'confirm' | 'done'

export function MfaSetupPage() {
  const [step, setStep] = useState<Step>('intro')
  const [qrData, setQrData] = useState<{ qrCodeUrl: string; secret: string } | null>(null)
  const [token, setToken] = useState('')

  const setupMutation = useMutation({
    mutationFn: () => api.post('/auth/mfa/setup').then(r => r.data),
    onSuccess: (data) => { setQrData(data); setStep('qr') },
    onError: () => toast.error('Erro ao configurar MFA'),
  })

  const confirmMutation = useMutation({
    mutationFn: (token: string) => api.post('/auth/mfa/confirm', { token }).then(r => r.data),
    onSuccess: () => { setStep('done'); toast.success('MFA ativado com sucesso!') },
    onError: () => toast.error('Código inválido. Tente novamente.'),
  })

  const disableMutation = useMutation({
    mutationFn: () => api.delete('/auth/mfa').then(r => r.data),
    onSuccess: () => { toast.success('MFA desativado'); setStep('intro'); setQrData(null) },
  })

  return (
    <AppShell title="Autenticação em Dois Fatores (MFA)" subtitle="Configure o MFA para proteger sua conta admin">
      <div className="max-w-md mx-auto space-y-6">

        {step === 'intro' && (
          <div className="card p-6 space-y-5 text-center">
            <div className="flex justify-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-100 text-primary-600">
                <Shield size={32} />
              </div>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-800">Proteja sua conta com MFA</h2>
              <p className="text-sm text-slate-500 mt-1">
                Use um aplicativo autenticador (Google Authenticator, Authy) para gerar códigos de acesso.
              </p>
            </div>
            <div className="p-4 bg-blue-50 rounded-xl border border-blue-100 text-left space-y-2">
              <p className="text-xs font-semibold text-blue-700">Como funciona:</p>
              <ol className="text-xs text-blue-600 space-y-1 list-decimal list-inside">
                <li>Clique em "Configurar MFA"</li>
                <li>Escaneie o QR Code com seu app autenticador</li>
                <li>Digite o código de 6 dígitos para confirmar</li>
                <li>No próximo login, o código será solicitado</li>
              </ol>
            </div>
            <button onClick={() => setupMutation.mutate()} disabled={setupMutation.isPending} className="btn-primary w-full">
              {setupMutation.isPending ? <LoadingSpinner size="sm" /> : <Shield size={16} />}
              Configurar MFA
            </button>
          </div>
        )}

        {step === 'qr' && qrData && (
          <div className="card p-6 space-y-5">
            <h2 className="text-base font-semibold text-slate-800">1. Escaneie o QR Code</h2>
            <div className="flex justify-center">
              <img src={qrData.qrCodeUrl} alt="QR Code MFA" className="w-48 h-48 rounded-xl border border-slate-200" />
            </div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
              <p className="text-xs text-slate-500 mb-1">Ou insira a chave manualmente:</p>
              <div className="flex items-center gap-2">
                <code className="text-xs font-mono text-slate-700 flex-1 break-all">{qrData.secret}</code>
                <button
                  onClick={() => { navigator.clipboard.writeText(qrData.secret); toast.success('Copiado!') }}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <Copy size={14} />
                </button>
              </div>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-800 mb-2">2. Digite o código de 6 dígitos</h3>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={token}
                onChange={e => setToken(e.target.value.replace(/\D/g, ''))}
                className="input text-center text-lg font-mono tracking-widest"
                placeholder="000000"
              />
            </div>
            <button
              onClick={() => confirmMutation.mutate(token)}
              disabled={token.length !== 6 || confirmMutation.isPending}
              className="btn-primary w-full"
            >
              {confirmMutation.isPending ? <LoadingSpinner size="sm" /> : 'Ativar MFA'}
            </button>
          </div>
        )}

        {step === 'done' && (
          <div className="card p-6 space-y-4 text-center">
            <div className="flex justify-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
                <CheckCircle2 size={32} />
              </div>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-800">MFA Ativado!</h2>
              <p className="text-sm text-slate-500 mt-1">
                Seu próximo login solicitará o código do autenticador.
              </p>
            </div>
            <button
              onClick={() => disableMutation.mutate()}
              disabled={disableMutation.isPending}
              className="btn-danger btn-sm mx-auto"
            >
              Desativar MFA
            </button>
          </div>
        )}
      </div>
    </AppShell>
  )
}
