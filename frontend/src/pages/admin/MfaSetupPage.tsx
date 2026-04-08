import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Shield, CheckCircle2, Copy, Sun, Moon, Monitor, Bell, Lock, Palette } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { LoadingSpinner, PageLoader } from '@/components/shared/LoadingSpinner'
import { toast } from '@/components/shared/Toast'
import api from '@/api/client'
import { getStoredTheme, setStoredTheme, ThemeMode } from '@/utils/theme'

type MfaStep = 'status' | 'setup' | 'confirm' | 'done'

export function MfaSetupPage() {
  const qc = useQueryClient()
  const [mfaStep, setMfaStep] = useState<MfaStep>('status')
  const [qrData, setQrData] = useState<{ qrCodeUrl: string; secret: string } | null>(null)
  const [token, setToken] = useState('')
  const [theme, setThemeState] = useState<ThemeMode>(getStoredTheme)

  const setTheme = (t: ThemeMode) => {
    setStoredTheme(t)
    setThemeState(t)
    toast.success(`Tema ${t === 'light' ? 'claro' : t === 'dark' ? 'escuro' : 'automático'} ativado`)
  }

  const { data: mfaStatus, isLoading: mfaLoading } = useQuery({
    queryKey: ['mfa-status'],
    queryFn: () => api.get('/auth/mfa/status').then(r => r.data as { enabled: boolean }),
  })

  const setupMutation = useMutation({
    mutationFn: () => api.post('/auth/mfa/setup').then(r => r.data),
    onSuccess: (data) => { setQrData(data); setMfaStep('confirm') },
    onError: () => toast.error('Erro ao configurar MFA'),
  })

  const confirmMutation = useMutation({
    mutationFn: (token: string) => api.post('/auth/mfa/confirm', { token }).then(r => r.data),
    onSuccess: () => {
      setMfaStep('done')
      qc.invalidateQueries({ queryKey: ['mfa-status'] })
      toast.success('MFA ativado com sucesso!')
    },
    onError: () => toast.error('Código inválido. Tente novamente.'),
  })

  const disableMutation = useMutation({
    mutationFn: () => api.delete('/auth/mfa').then(r => r.data),
    onSuccess: () => {
      toast.success('MFA desativado')
      setMfaStep('status')
      setQrData(null)
      setToken('')
      qc.invalidateQueries({ queryKey: ['mfa-status'] })
    },
  })

  const mfaEnabled = mfaStatus?.enabled

  const THEME_OPTIONS: { value: ThemeMode; label: string; icon: React.ReactNode }[] = [
    { value: 'light', label: 'Claro', icon: <Sun size={16} /> },
    { value: 'dark', label: 'Escuro', icon: <Moon size={16} /> },
    { value: 'system', label: 'Automático', icon: <Monitor size={16} /> },
  ]

  return (
    <AppShell title="Configurações" subtitle="Preferências e segurança da conta">
      <div className="max-w-2xl mx-auto space-y-6">

        {/* ─── Aparência ─── */}
        <div className="card p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-100 text-violet-600">
              <Palette size={18} />
            </div>
            <div>
              <h2 className="font-semibold text-slate-800">Aparência</h2>
              <p className="text-xs text-slate-500">Escolha o tema da interface</p>
            </div>
          </div>
          <div className="flex gap-2">
            {THEME_OPTIONS.map(opt => (
              <button
                key={opt.value}
                onClick={() => setTheme(opt.value)}
                className={`flex-1 flex flex-col items-center gap-2 py-3 px-2 rounded-xl border-2 text-sm font-medium transition-all ${
                  theme === opt.value
                    ? 'border-primary-500 bg-primary-50 text-primary-700'
                    : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
                }`}
              >
                {opt.icon}
                {opt.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-400">
            O tema escuro está em desenvolvimento — algumas telas podem não estar totalmente adaptadas.
          </p>
        </div>

        {/* ─── Notificações ─── */}
        <div className="card p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
              <Bell size={18} />
            </div>
            <div>
              <h2 className="font-semibold text-slate-800">Notificações</h2>
              <p className="text-xs text-slate-500">Controle o que você recebe</p>
            </div>
          </div>
          <div className="space-y-3">
            {[
              { label: 'Solicitações de férias pendentes', key: 'notif_pending' },
              { label: 'Aprovações e rejeições', key: 'notif_reviews' },
              { label: 'Novos usuários aguardando aprovação', key: 'notif_users' },
            ].map(item => (
              <label key={item.key} className="flex items-center justify-between cursor-pointer group">
                <span className="text-sm text-slate-700">{item.label}</span>
                <div className="relative">
                  <input
                    type="checkbox"
                    defaultChecked
                    className="sr-only peer"
                    onChange={() => toast.success('Preferência salva')}
                  />
                  <div className="w-10 h-6 bg-slate-200 peer-checked:bg-primary-500 rounded-full transition-colors" />
                  <div className="absolute top-1 left-1 w-4 h-4 bg-white rounded-full shadow transition-transform peer-checked:translate-x-4" />
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* ─── MFA ─── */}
        <div className="card p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${mfaEnabled ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}>
                <Lock size={18} />
              </div>
              <div>
                <h2 className="font-semibold text-slate-800">Autenticação em Dois Fatores (MFA)</h2>
                <p className="text-xs text-slate-500">Proteja seu login com um código adicional</p>
              </div>
            </div>
            {mfaLoading ? (
              <LoadingSpinner size="sm" />
            ) : (
              <span className={`badge ${mfaEnabled ? 'badge-approved' : 'bg-slate-100 text-slate-500'}`}>
                {mfaEnabled ? 'Ativo' : 'Inativo'}
              </span>
            )}
          </div>

          {mfaLoading ? (
            <PageLoader />
          ) : mfaEnabled && mfaStep !== 'setup' && mfaStep !== 'confirm' ? (
            /* MFA ativo */
            <div className="space-y-4">
              <div className="flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-100 rounded-xl">
                <CheckCircle2 size={20} className="text-emerald-600 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-emerald-800">MFA está ativo na sua conta</p>
                  <p className="text-xs text-emerald-600 mt-0.5">Cada login solicitará um código do seu aplicativo autenticador.</p>
                </div>
              </div>
              <button
                onClick={() => disableMutation.mutate()}
                disabled={disableMutation.isPending}
                className="btn-danger btn-sm"
              >
                {disableMutation.isPending ? <LoadingSpinner size="sm" /> : <Lock size={13} />}
                Desativar MFA
              </button>
            </div>
          ) : mfaStep === 'status' || mfaStep === 'done' ? (
            /* MFA inativo — intro */
            <div className="space-y-4">
              <div className="p-4 bg-blue-50 rounded-xl border border-blue-100 text-left space-y-2">
                <p className="text-xs font-semibold text-blue-700">Como funciona:</p>
                <ol className="text-xs text-blue-600 space-y-1 list-decimal list-inside">
                  <li>Clique em "Configurar MFA"</li>
                  <li>Escaneie o QR Code com Google Authenticator ou Authy</li>
                  <li>Digite o código de 6 dígitos para confirmar</li>
                  <li>No próximo login, o código será solicitado</li>
                </ol>
              </div>
              <button onClick={() => { setMfaStep('setup'); setupMutation.mutate() }} disabled={setupMutation.isPending} className="btn-primary btn-sm">
                {setupMutation.isPending ? <LoadingSpinner size="sm" /> : <Shield size={14} />}
                Configurar MFA
              </button>
            </div>
          ) : mfaStep === 'confirm' && qrData ? (
            /* Escanear QR code */
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-slate-800">1. Escaneie o QR Code</h3>
              <div className="flex justify-center">
                <img src={qrData.qrCodeUrl} alt="QR Code MFA" className="w-48 h-48 rounded-xl border border-slate-200" />
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <p className="text-xs text-slate-500 mb-1">Ou insira a chave manualmente:</p>
                <div className="flex items-center gap-2">
                  <code className="text-xs font-mono text-slate-700 flex-1 break-all">{qrData.secret}</code>
                  <button onClick={() => { navigator.clipboard.writeText(qrData.secret); toast.success('Copiado!') }} className="text-slate-400 hover:text-slate-600">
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
              <div className="flex gap-2">
                <button onClick={() => { setMfaStep('status'); setQrData(null) }} className="btn-secondary btn-sm">Cancelar</button>
                <button
                  onClick={() => confirmMutation.mutate(token)}
                  disabled={token.length !== 6 || confirmMutation.isPending}
                  className="btn-primary btn-sm"
                >
                  {confirmMutation.isPending ? <LoadingSpinner size="sm" /> : 'Ativar MFA'}
                </button>
              </div>
            </div>
          ) : null}
        </div>

        {/* ─── Versão ─── */}
        <p className="text-center text-xs text-slate-400">Férias OTM · Accenture LATAM · v1.0.0</p>
      </div>
    </AppShell>
  )
}
