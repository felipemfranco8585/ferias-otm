// Microsoft Graph API — busca gestor direto pelo email corporativo
// Requer: AZURE_TENANT_ID, AZURE_CLIENT_ID, AZURE_CLIENT_SECRET no .env

let cachedToken: { token: string; expiresAt: number } | null = null

async function getAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt - 60_000) {
    return cachedToken.token
  }

  const tenantId = process.env.AZURE_TENANT_ID
  const clientId = process.env.AZURE_CLIENT_ID
  const clientSecret = process.env.AZURE_CLIENT_SECRET

  if (!tenantId || !clientId || !clientSecret) {
    throw new Error('Azure AD não configurado (AZURE_TENANT_ID, AZURE_CLIENT_ID, AZURE_CLIENT_SECRET)')
  }

  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: clientId,
    client_secret: clientSecret,
    scope: 'https://graph.microsoft.com/.default',
  })

  const res = await fetch(
    `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`,
    { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString() }
  )

  if (!res.ok) {
    const err = await res.text()
    throw new Error(`Erro ao obter token Azure: ${err}`)
  }

  const data = await res.json() as { access_token: string; expires_in: number }
  cachedToken = { token: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 }
  return cachedToken.token
}

export interface GraphUser {
  displayName: string
  mail: string
  jobTitle?: string
  department?: string
}

export async function getGraphUserAndManager(email: string): Promise<{
  user: GraphUser | null
  manager: GraphUser | null
}> {
  const token = await getAccessToken()

  const headers = { Authorization: `Bearer ${token}` }
  const select = '$select=displayName,mail,jobTitle,department'

  // Busca dados do usuário
  const userRes = await fetch(
    `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(email)}?${select}`,
    { headers }
  )

  if (!userRes.ok) return { user: null, manager: null }

  const user = await userRes.json() as GraphUser

  // Busca gestor direto
  const managerRes = await fetch(
    `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(email)}/manager?${select}`,
    { headers }
  )

  const manager = managerRes.ok ? await managerRes.json() as GraphUser : null

  return { user, manager }
}
