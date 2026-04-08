import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff, LogIn } from 'lucide-react'
import { authApi } from '@/api/auth'
import { useAuthStore } from '@/store/authStore'
import { toast } from '@/components/shared/Toast'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'

const schema = z.object({
  enterpriseId: z.string().min(1, 'ID corporativo obrigatório'),
  password: z.string().min(1, 'Senha obrigatória'),
})

type FormData = z.infer<typeof schema>

export function LoginPage() {
  const navigate = useNavigate()
  const setAuth = useAuthStore(s => s.setAuth)
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  })

  const onSubmit = async (data: FormData) => {
    setLoading(true)
    try {
      const result = await authApi.login(data.enterpriseId, data.password)
      setAuth(result.user, result.accessToken, result.refreshToken)

      if (result.user.role === 'SUPER_ADMIN') {
        navigate('/admin/dashboard')
      } else if (result.user.role === 'MANAGER') {
        navigate('/dashboard')
      } else {
        navigate('/dashboard')
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Erro ao realizar login'
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex bg-slate-950">
      {/* Painel esquerdo - branding */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12 bg-gradient-to-br from-[#1a1d2e] via-[#2d1f6e] to-[#1a1d2e] relative overflow-hidden">
        {/* Decoração */}
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-20 right-20 w-72 h-72 rounded-full bg-primary-500 blur-3xl" />
          <div className="absolute bottom-20 left-10 w-96 h-96 rounded-full bg-violet-500 blur-3xl" />
        </div>

        {/* Logo */}
        <div className="relative flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-600 text-white font-bold">
            A
          </div>
          <div>
            <p className="text-white font-semibold">Accenture</p>
            <p className="text-slate-400 text-xs">LATAM · Gestão de Férias</p>
          </div>
        </div>

        {/* Conteúdo central */}
        <div className="relative space-y-6">
          <div className="space-y-1">
            <h2 className="text-4xl font-bold text-white leading-tight">
              Gestão de Férias
              <br />
              <span className="text-primary-400">LATAM</span>
            </h2>
            <p className="text-slate-400 text-lg mt-2">
              Controle inteligente de férias para toda a região.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            {[
              { flag: '🇧🇷', country: 'Brasil', stat: '30 dias' },
              { flag: '🇦🇷', country: 'Argentina', stat: '14 dias' },
              { flag: '🇨🇴', country: 'Colômbia', stat: '15 dias' },
              { flag: '🇲🇽', country: 'México', stat: '12 dias' },
            ].map(item => (
              <div key={item.country} className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/10">
                <span className="text-xl">{item.flag}</span>
                <span className="text-white text-sm font-medium">{item.country}</span>
                <span className="ml-auto text-primary-400 text-sm font-semibold">{item.stat}/ano</span>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-slate-600 text-xs">
          © 2026 Accenture. Todos os direitos reservados.
        </p>
      </div>

      {/* Painel direito - form */}
      <div className="flex flex-1 items-center justify-center p-8 bg-white">
        <div className="w-full max-w-sm">
          <div className="mb-8 space-y-1">
            <h1 className="text-2xl font-bold text-slate-900">Entrar na plataforma</h1>
            <p className="text-slate-500 text-sm">Use seu ID Accenture para acessar</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="label">ID Accenture</label>
              <input
                {...register('enterpriseId')}
                className={`input ${errors.enterpriseId ? 'input-error' : ''}`}
                placeholder="ex: joao.silva"
                autoFocus
                autoComplete="username"
              />
              {errors.enterpriseId && (
                <p className="text-red-500 text-xs mt-1">{errors.enterpriseId.message}</p>
              )}
            </div>

            <div>
              <label className="label">Senha</label>
              <div className="relative">
                <input
                  {...register('password')}
                  type={showPass ? 'text' : 'password'}
                  className={`input pr-10 ${errors.password ? 'input-error' : ''}`}
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(p => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {errors.password && (
                <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>
              )}
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full py-2.5 mt-6">
              {loading ? <LoadingSpinner size="sm" /> : <LogIn size={16} />}
              {loading ? 'Entrando...' : 'Entrar'}
            </button>
          </form>

          <p className="text-center text-sm text-slate-500 mt-6">
            Novo por aqui?{' '}
            <Link to="/cadastro" className="text-primary-600 font-medium hover:underline">
              Criar conta
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
