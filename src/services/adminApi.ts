import { API_BASE_URL } from './auth'

export interface CafeUser {
  id: number
  name: string
  phone: string
  agentCode?: string | null
  shopName?: string | null
  status: string
  role?: string | null
  createdAt?: string
  [key: string]: unknown
}

export interface DashboardStats {
  users: {
    total: number
    pending: number
    approved: number
    rejected: number
  }
  categories: {
    total: number
  }
  transactions: {
    total: number
    totalRevenue: number
    totalItemsSold: number
    todayCount: number
    todayRevenue: number
  }
  recentUsers: CafeUser[]
}

export type ApprovalStatus = 'APPROVED' | 'REJECTED'

export class UnauthorizedError extends Error {
  constructor(message = 'Your session has expired. Please sign in again.') {
    super(message)
    this.name = 'UnauthorizedError'
  }
}

async function authorizedRequest<T>(
  path: string,
  token: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  })

  if (response.status === 401 || response.status === 403) {
    throw new UnauthorizedError()
  }

  const contentType = response.headers.get('content-type') ?? ''
  const data = contentType.includes('application/json')
    ? await response.json()
    : { message: await response.text() }

  if (!response.ok) {
    const message =
      data && typeof data === 'object' && 'message' in data && typeof data.message === 'string'
        ? data.message
        : `Request failed with status ${response.status}`
    throw new Error(message)
  }

  return data as T
}

export function fetchDashboardStats(token: string): Promise<DashboardStats> {
  return authorizedRequest<DashboardStats>('/admin/dashboard', token)
}

export function fetchAllUsers(token: string): Promise<CafeUser[]> {
  return authorizedRequest<CafeUser[]>('/admin/users', token)
}

export function updateUserStatus(
  token: string,
  userId: number,
  status: ApprovalStatus,
): Promise<{ message: string; user: CafeUser }> {
  return authorizedRequest<{ message: string; user: CafeUser }>(
    `/admin/users/${userId}/status`,
    token,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    },
  )
}
