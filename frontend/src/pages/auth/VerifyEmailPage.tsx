import { useEffect, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react'
import api from '@/api/client'

export function VerifyEmailPage() {
  const [params] = useSearchParams()
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading')
  const [message, setMessage] = useState('')
  const [enterpriseId, setEnterpriseId] = useState('')

  useEffect(() => {
    const token = params.get('token')
    if (!token) { setStatus('error'); setMessage('Token não encontrado na URL.'); return }

    api.get(`/auth/verify-email?token=${token}`)
      .then(r => {
        setStatus('success')
        setMessage(r.data.message)
        setEnterpriseId(r.data.enterpriseId)
      })
      .catch(err => {
        setStatus('error')
        setMessage(err.response?.data?.error || 'Link inválido ou expirado.')
      })
  }, [params])

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-md card p-8 text-center space-y-5">
        {status === 'loading' && (
          <>
            <Loader2 size={40} className="animate-spin text-primary-500 mx-auto" />
            <p className="text-slate-600">Verificando seu email...</p>
          </>
        )}

        {status === 'success' && (
          <>
            <div className="flex justify-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
                <CheckCircle2 size={36} />
              </div>
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">Email verificado!</h2>
              <p className="text-sm text-slate-500 mt-1">{message}</p>
            </div>
            {enterpriseId && (
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-sm">
                <p className="text-slate-500">Seu ID Accenture:</p>
                <p className="font-mono font-semibold text-slate-800 text-lg">{enterpriseId}</p>
                <p className="text-xs text-slate-400 mt-1">Use este ID para fazer login</p>
              </div>
            )}
            <Link to="/login" className="btn-primary w-full">
              Fazer login agora
            </Link>
          </>
        )}

        {status === 'error' && (
          <>
            <div className="flex justify-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100 text-red-600">
                <XCircle size={36} />
              </div>
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">Link inválido</h2>
              <p className="text-sm text-slate-500 mt-1">{message}</p>
            </div>
            <div className="space-y-2">
              <Link to="/login" className="btn-secondary w-full">Voltar ao login</Link>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
