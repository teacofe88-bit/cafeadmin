import { useState } from 'react'
import { LoginPage } from './pages/LoginPage'
import {
  clearAuthSession,
  getStoredAuthSession,
  type AuthSession,
} from './services/auth'
import './App.css'

function App() {
  const [session, setSession] = useState<AuthSession | null>(() =>
    getStoredAuthSession(),
  )

  const handleLogout = () => {
    clearAuthSession()
    setSession(null)
  }

  if (!session) {
    return <LoginPage onLoginSuccess={setSession} />
  }

  const displayName =
    session.user?.name || session.user?.email || session.email || 'Admin'

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <div className="dashboard-brand">
          <span className="dashboard-badge">Cafe Admin</span>
          <h1>Welcome, {displayName}</h1>
        </div>
        <button type="button" className="logout-button" onClick={handleLogout}>
          Sign Out
        </button>
      </header>

      <section className="dashboard-card">
        <h2>Active Session</h2>
        <p className="dashboard-copy">
          You are authenticated with the Cafe Admin API.
        </p>
        <dl className="session-details">
          <div>
            <dt>Email</dt>
            <dd>{session.email}</dd>
          </div>
          {session.user?.role && (
            <div>
              <dt>Role</dt>
              <dd>{session.user.role}</dd>
            </div>
          )}
          <div>
            <dt>Token Status</dt>
            <dd>{session.token ? 'Active bearer token stored' : 'Session active'}</dd>
          </div>
        </dl>
      </section>
    </main>
  )
}

export default App
