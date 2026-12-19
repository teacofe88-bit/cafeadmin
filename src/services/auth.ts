export const API_BASE_URL = 'https://cafe-lilac-five.vercel.app'
export const ADMIN_LOGIN_URL = `${API_BASE_URL}/admin/login`

export interface LoginCredentials {
  phone: string
  password: string
}

export interface AdminUser {
  id: number
  name: string
  phone: string
  [key: string]: unknown
}

export interface LoginResponse {
  token?: string
  message?: string
  admin?: AdminUser
  [key: string]: unknown
}

export interface AuthSession {
  token: string
  admin: AdminUser
}

const AUTH_STORAGE_KEY = 'cafe_admin_auth'

/**
 * Authenticates an admin user against POST /admin/login.
 */
export async function loginAdmin(
  credentials: LoginCredentials,
): Promise<AuthSession> {
  const response = await fetch(ADMIN_LOGIN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      phone: credentials.phone.trim(),
      password: credentials.password,
    }),
  })

  const contentType = response.headers.get('content-type') ?? ''
  let data: LoginResponse = {}

  if (contentType.includes('application/json')) {
    data = (await response.json()) as LoginResponse
  } else {
    const text = await response.text()
    if (text) {
      data = { message: text }
    }
  }

  if (!response.ok) {
    const message =
      typeof data.message === 'string' && data.message.trim()
        ? data.message
        : `Login failed with status ${response.status}`
    throw new Error(message)
  }

  if (!data.token || !data.admin) {
    throw new Error('Invalid response from login server.')
  }

  return {
    token: data.token,
    admin: data.admin,
  }
}

export function saveAuthSession(session: AuthSession, remember: boolean): void {
  const serialized = JSON.stringify(session)
  if (remember) {
    localStorage.setItem(AUTH_STORAGE_KEY, serialized)
    sessionStorage.removeItem(AUTH_STORAGE_KEY)
  } else {
    sessionStorage.setItem(AUTH_STORAGE_KEY, serialized)
    localStorage.removeItem(AUTH_STORAGE_KEY)
  }
}

export function getStoredAuthSession(): AuthSession | null {
  const raw =
    sessionStorage.getItem(AUTH_STORAGE_KEY) ??
    localStorage.getItem(AUTH_STORAGE_KEY)

  if (!raw) return null

  try {
    const parsed = JSON.parse(raw) as Partial<AuthSession>
    if (!parsed.token || !parsed.admin) {
      clearAuthSession()
      return null
    }
    return parsed as AuthSession
  } catch {
    clearAuthSession()
    return null
  }
}

export function clearAuthSession(): void {
  localStorage.removeItem(AUTH_STORAGE_KEY)
  sessionStorage.removeItem(AUTH_STORAGE_KEY)
}
