import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Lock, Eye, EyeOff, CheckCircle } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import api from '@/api/client'

export function SetPasswordPage() {
  const navigate = useNavigate()
  const { user, setAuth, accessToken, refreshToken } = useAuthStore()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (password.length < 8) { setError('Senha deve ter ao menos 8 caracteres'); return }
    if (password !== confirm) { setError('As senhas não coincidem'); return }

    setLoading(true)
    try {
      await api.patch('/users/me/set-password', { newPassword: password })
      // Atualiza o user no store limpando mustChangePassword
      if (user && accessToken && refreshToken) {
        setAuth({ ...user, mustChangePassword: false }, accessToken, refreshToken)
      }
      navigate('/dashboard', { replace: true })
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Erro ao definir senha'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-600 mb-4">
            <span className="text-white font-black text-2xl leading-none">&gt;</span>
          </div>
          <h1 className="text-white font-bold text-xl">Accenture · Férias OTM</h1>
        </div>

        <div className="bg-white rounded-2xl shadow-xl p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100">
              <Lock size={20} className="text-amber-600" />
            </div>
            <div>
              <h2 className="font-bold text-slate-800 text-lg">Primeiro acesso</h2>
              <p className="text-slate-500 text-sm">Olá, {user?.firstName}! Defina sua senha para continuar.</p>
            </div>
          </div>

          <div className="p-3 bg-amber-50 border border-amber-100 rounded-xl mb-6">
            <p className="text-xs text-amber-700">
              Sua conta foi criada pelo administrador. Para garantir a segurança, você deve definir uma senha pessoal antes de continuar.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Nova senha</label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="input pr-10"
                  placeholder="Mínimo 8 caracteres"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowPw(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {/* Indicador de força */}
              {password.length > 0 && (
                <div className="mt-1.5 flex gap-1">
                  {[8, 12, 16].map((len, i) => (
                    <div key={i} className={`h-1 flex-1 rounded-full transition-colors ${password.length >= len ? ['bg-red-400', 'bg-amber-400', 'bg-emerald-400'][i] : 'bg-slate-200'}`} />
                  ))}
                  <span className="text-[10px] text-slate-400 ml-1">
                    {password.length < 8 ? 'Fraca' : password.length < 12 ? 'Média' : 'Forte'}
                  </span>
                </div>
              )}
            </div>

            <div>
              <label className="label">Confirmar senha</label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  value={confirm}
                  onChange={e => setConfirm(e.target.value)}
                  className="input pr-10"
                  placeholder="Repita a senha"
                />
                {confirm.length > 0 && (
                  <CheckCircle
                    size={16}
                    className={`absolute right-3 top-1/2 -translate-y-1/2 transition-colors ${confirm === password ? 'text-emerald-500' : 'text-red-400'}`}
                  />
                )}
              </div>
            </div>

            {error && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{error}</p>
            )}

            <button
              type="submit"
              disabled={loading || password.length < 8}
              className="btn-primary w-full justify-center py-2.5"
            >
              {loading ? 'Salvando...' : 'Definir senha e entrar'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
