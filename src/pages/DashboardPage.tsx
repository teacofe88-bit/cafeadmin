import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  fetchAllUsers,
  fetchDashboardStats,
  UnauthorizedError,
  updateUserStatus,
  type ApprovalStatus,
  type CafeUser,
  type DashboardStats,
} from '../services/adminApi'
import type { AuthSession } from '../services/auth'

interface DashboardPageProps {
  session: AuthSession
  onLogout: () => void
}

type ActiveTab = 'overview' | 'approvals'
type StatusFilter = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'

function normalizeStatus(status?: string | null): string {
  return (status ?? 'pending').toUpperCase()
}

function getStatusBadgeClass(status?: string | null): string {
  const normalized = normalizeStatus(status)
  if (normalized === 'APPROVED') return 'status-badge status-approved'
  if (normalized === 'REJECTED') return 'status-badge status-rejected'
  return 'status-badge status-pending'
}

export function DashboardPage({ session, onLogout }: DashboardPageProps) {
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview')
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [users, setUsers] = useState<CafeUser[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [actionMessage, setActionMessage] = useState<string | null>(null)
  const [updatingUserId, setUpdatingUserId] = useState<number | null>(null)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('PENDING')
  const [searchQuery, setSearchQuery] = useState('')

  const fetchAndSetData = useCallback(async () => {
    const [dashboardData, usersData] = await Promise.all([
      fetchDashboardStats(session.token),
      fetchAllUsers(session.token),
    ])
    return { dashboardData, usersData }
  }, [session.token])

  const handleRefresh = async () => {
    setIsLoading(true)
    setErrorMessage(null)
    try {
      const { dashboardData, usersData } = await fetchAndSetData()
      setStats(dashboardData)
      setUsers(usersData)
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        onLogout()
        return
      }
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Failed to load admin dashboard data.',
      )
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false

    fetchAndSetData()
      .then(({ dashboardData, usersData }) => {
        if (cancelled) return
        setStats(dashboardData)
        setUsers(usersData)
        setErrorMessage(null)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        if (error instanceof UnauthorizedError) {
          onLogout()
          return
        }
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Failed to load admin dashboard data.',
        )
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [fetchAndSetData, onLogout])

  const handleStatusChange = async (userId: number, nextStatus: ApprovalStatus) => {
    setUpdatingUserId(userId)
    setErrorMessage(null)
    setActionMessage(null)

    try {
      const result = await updateUserStatus(session.token, userId, nextStatus)
      setUsers((prev) =>
        prev.map((user) =>
          user.id === userId ? { ...user, ...result.user, status: nextStatus } : user,
        ),
      )
      setActionMessage(
        nextStatus === 'APPROVED'
          ? `${result.user.name || 'User'} approved (push notification sent if registered).`
          : `${result.user.name || 'User'} marked as rejected.`,
      )

      const refreshedStats = await fetchDashboardStats(session.token)
      setStats(refreshedStats)
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        onLogout()
        return
      }
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to update user status.',
      )
    } finally {
      setUpdatingUserId(null)
    }
  }

  const userCounts = useMemo(() => {
    let pending = 0
    let approved = 0
    let rejected = 0

    for (const user of users) {
      const s = normalizeStatus(user.status)
      if (s === 'APPROVED') approved += 1
      else if (s === 'REJECTED') rejected += 1
      else pending += 1
    }

    return {
      all: users.length,
      pending,
      approved,
      rejected,
    }
  }, [users])

  const filteredUsers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return users.filter((user) => {
      const normalized = normalizeStatus(user.status)
      if (statusFilter !== 'ALL' && normalized !== statusFilter) {
        return false
      }

      if (!query) return true

      return [user.name, user.phone, user.shopName, user.agentCode]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(query))
    })
  }, [users, statusFilter, searchQuery])

  const recentUsers = stats?.recentUsers ?? users.slice(0, 5)
  const pendingCount = stats?.users.pending ?? userCounts.pending

  return (
    <div className="admin-layout">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="topbar-brand">
            <div className="topbar-logo" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
                <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
              </svg>
            </div>
            <div>
              <span className="topbar-title">Cafe Admin</span>
              <span className="topbar-user">
                {session.admin.name} · {session.admin.phone}
              </span>
            </div>
          </div>

          <nav className="topbar-nav" aria-label="Admin sections">
            <button
              type="button"
              className={`nav-tab ${activeTab === 'overview' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('overview')}
            >
              Dashboard
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'approvals' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('approvals')}
            >
              Approve List
              {pendingCount > 0 && (
                <span className="nav-badge">{pendingCount}</span>
              )}
            </button>
          </nav>

          <div className="topbar-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={() => void handleRefresh()}
              disabled={isLoading}
            >
              {isLoading ? 'Refreshing...' : 'Refresh'}
            </button>
            <button
              type="button"
              className="logout-button"
              onClick={onLogout}
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="admin-main">
        {errorMessage && (
          <div className="banner banner-error" role="alert">
            <span>{errorMessage}</span>
            <button
              type="button"
              className="banner-dismiss"
              onClick={() => setErrorMessage(null)}
              aria-label="Dismiss error"
            >
              ×
            </button>
          </div>
        )}

        {actionMessage && (
          <div className="banner banner-success" role="status">
            <span>{actionMessage}</span>
            <button
              type="button"
              className="banner-dismiss"
              onClick={() => setActionMessage(null)}
              aria-label="Dismiss notice"
            >
              ×
            </button>
          </div>
        )}

        {isLoading && !stats ? (
          <section className="loading-panel" aria-busy="true">
            <span className="spinner spinner-dark" aria-hidden="true" />
            <p>Loading dashboard and user approvals...</p>
          </section>
        ) : activeTab === 'overview' ? (
          <>
            <section className="section-header">
              <div>
                <h1>Dashboard Overview</h1>
                <p>Live user and category metrics.</p>
              </div>
              {pendingCount > 0 && (
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => {
                    setStatusFilter('PENDING')
                    setActiveTab('approvals')
                  }}
                >
                  Review {pendingCount} Pending
                </button>
              )}
            </section>

            <section className="kpi-grid" aria-label="Key metrics">
              <article className="kpi-card">
                <span className="kpi-label">Registered Users</span>
                <strong className="kpi-value">{stats?.users.total ?? 0}</strong>
                <span className="kpi-meta">
                  {stats?.users.approved ?? 0} approved ·{' '}
                  {stats?.users.pending ?? 0} pending ·{' '}
                  {stats?.users.rejected ?? 0} rejected
                </span>
              </article>

              <article className="kpi-card">
                <span className="kpi-label">Menu Categories</span>
                <strong className="kpi-value">
                  {stats?.categories.total ?? 0}
                </strong>
                <span className="kpi-meta">Active catalog categories</span>
              </article>
            </section>

            <section className="panel-card">
              <div className="panel-header">
                <div>
                  <h2>Recent Users</h2>
                  <p>Latest registrations ordered by newest first.</p>
                </div>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setActiveTab('approvals')}
                >
                  Open Approve List
                </button>
              </div>

              <UserApprovalTable
                users={recentUsers}
                updatingUserId={updatingUserId}
                onStatusChange={handleStatusChange}
                emptyMessage="No users registered yet."
              />
            </section>
          </>
        ) : (
          <>
            <section className="section-header">
              <div>
                <h1>Approve List</h1>
                <p>
                  Review cafe agent registrations and approve or reject access.
                </p>
              </div>
            </section>

            <section className="panel-card">
              <div className="toolbar">
                <div className="filter-pills" role="tablist" aria-label="Filter by status">
                  {(
                    [
                      { key: 'PENDING', label: `Pending (${userCounts.pending})` },
                      { key: 'APPROVED', label: `Approved (${userCounts.approved})` },
                      { key: 'REJECTED', label: `Rejected (${userCounts.rejected})` },
                      { key: 'ALL', label: `All (${userCounts.all})` },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      role="tab"
                      aria-selected={statusFilter === item.key}
                      className={`filter-pill ${statusFilter === item.key ? 'is-active' : ''}`}
                      onClick={() => setStatusFilter(item.key)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="search-box">
                  <input
                    type="search"
                    placeholder="Search name, phone, shop, or code..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    aria-label="Search users"
                  />
                </div>
              </div>

              <UserApprovalTable
                users={filteredUsers}
                updatingUserId={updatingUserId}
                onStatusChange={handleStatusChange}
                emptyMessage={
                  searchQuery.trim()
                    ? 'No users match your search.'
                    : `No ${statusFilter.toLowerCase()} users found.`
                }
              />
            </section>
          </>
        )}
      </main>
    </div>
  )
}

interface UserApprovalTableProps {
  users: CafeUser[]
  updatingUserId: number | null
  onStatusChange: (userId: number, status: ApprovalStatus) => void
  emptyMessage: string
}

function UserApprovalTable({
  users,
  updatingUserId,
  onStatusChange,
  emptyMessage,
}: UserApprovalTableProps) {
  if (users.length === 0) {
    return <div className="empty-state">{emptyMessage}</div>
  }

  return (
    <div className="table-scroll">
      <table className="users-table">
        <thead>
          <tr>
            <th>User</th>
            <th>Phone</th>
            <th>Shop / Agent</th>
            <th>Status</th>
            <th className="actions-col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => {
            const normalized = normalizeStatus(user.status)
            const isUpdating = updatingUserId === user.id

            return (
              <tr key={user.id}>
                <td>
                  <div className="user-cell">
                    <strong>{user.name || `User #${user.id}`}</strong>
                    <span className="cell-sub">
                      ID #{user.id}
                      {user.role ? ` · ${user.role}` : ''}
                    </span>
                  </div>
                </td>
                <td>{user.phone || '—'}</td>
                <td>
                  <div className="user-cell">
                    <span>{user.shopName || '—'}</span>
                    {user.agentCode && (
                      <span className="cell-sub">Code: {user.agentCode}</span>
                    )}
                  </div>
                </td>
                <td>
                  <span className={getStatusBadgeClass(user.status)}>
                    {normalized}
                  </span>
                </td>
                <td className="actions-col">
                  <div className="row-actions">
                    {normalized !== 'APPROVED' && (
                      <button
                        type="button"
                        className="approve-button"
                        disabled={isUpdating}
                        onClick={() => onStatusChange(user.id, 'APPROVED')}
                      >
                        {isUpdating ? 'Saving...' : 'Approve'}
                      </button>
                    )}
                    {normalized !== 'REJECTED' && (
                      <button
                        type="button"
                        className="reject-button"
                        disabled={isUpdating}
                        onClick={() => onStatusChange(user.id, 'REJECTED')}
                      >
                        Reject
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
