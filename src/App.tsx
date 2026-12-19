import { useState } from 'react'
import { DashboardPage } from './pages/DashboardPage'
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

  return <DashboardPage session={session} onLogout={handleLogout} />
}

export default App
