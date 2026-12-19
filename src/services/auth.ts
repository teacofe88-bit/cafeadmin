export const API_BASE_URL = 'https://cafe-lilac-five.vercel.app'
export const ADMIN_LOGIN_URL = `${API_BASE_URL}/admin/login`

export interface LoginCredentials {
  email: string
  password: string
}

export interface AdminUser {
  id?: string
  name?: string
  email?: string
  role?: string
  [key: string]: unknown
}

export interface LoginResponse {
  token?: string
  accessToken?: string
  message?: string
  admin?: AdminUser
  user?: AdminUser
  [key: string]: unknown
}

export interface AuthSession {
  token: string | null
  user: AdminUser | null
  email: string
  raw: LoginResponse
}

const AUTH_STORAGE_KEY = 'cafe_admin_auth'

/**
 * Authenticates an admin user against the cafe-lilac-five API.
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
      email: credentials.email.trim(),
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

  const token =
    typeof data.token === 'string'
      ? data.token
      : typeof data.accessToken === 'string'
        ? data.accessToken
        : null

  const user = data.admin ?? data.user ?? null

  return {
    token,
    user,
    email: user?.email ?? credentials.email.trim(),
    raw: data,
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
    return JSON.parse(raw) as AuthSession
  } catch {
    clearAuthSession()
    return null
  }
}

export function clearAuthSession(): void {
  localStorage.removeItem(AUTH_STORAGE_KEY)
  sessionStorage.removeItem(AUTH_STORAGE_KEY)
}
