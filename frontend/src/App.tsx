
import { useState } from 'react'
import './App.css'

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false)

  if (isLoggedIn) {
    return (
      <div className="dashboard-page">
        <aside className="sidebar">
          <div className="sidebar-brand">
            <div className="brand-icon">S</div>
            <h2>SYNCORA</h2>
          </div>

          <p className="sidebar-label">WORKSPACE</p>

          <div className="sidebar-link active">
            <span>▦</span> Dashboard
          </div>

          <div className="sidebar-link">
            <span>◷</span> Recent Sessions
          </div>

          <div className="sidebar-link">
            <span>↻</span> Recovery
          </div>

          <div className="sidebar-bottom">
            <div className="sidebar-link">
              <span>⚙</span> Settings
            </div>

            <button
              className="logout-button"
              onClick={() => setIsLoggedIn(false)}
            >
              Sign out
            </button>
          </div>
        </aside>

        <main className="dashboard-main">
          <header className="dashboard-header">
            <div>
              <h2>My Workspace</h2>
              <p>Welcome back! Continue where you left off.</p>
            </div>

            <div className="user-avatar">U</div>
          </header>

          <section className="welcome-section">
            <div>
              <p className="welcome-label">YOUR WORKSPACE</p>
              <h1>Good to see you again!</h1>
              <p>
                Your work is important. SYNCORA helps you
                continue exactly where you stopped.
              </p>
            </div>

            <div className="welcome-icon">↗</div>
          </section>

          <section className="stats-section">
            <div className="stat-card">
              <p>Active Sessions</p>
              <h2>01</h2>
              <span>Your current workspace</span>
            </div>

            <div className="stat-card">
              <p>Saved Workspaces</p>
              <h2>03</h2>
              <span>Ready to continue</span>
            </div>

            <div className="stat-card">
              <p>Sync Status</p>
              <h2 className="sync-status">Online</h2>
              <span>Connection available</span>
            </div>
          </section>

          <section className="workspace-section">
            <div className="section-heading">
              <div>
                <h2>Continue Working</h2>
                <p>Pick up from your previous activity.</p>
              </div>

              <button className="new-workspace-button">
                + New Workspace
              </button>
            </div>

            <div className="workspace-card">
              <div className="workspace-symbol">▦</div>

              <div className="workspace-info">
                <h3>My First Dashboard</h3>
                <p>Dashboard Builder · Last active just now</p>
                <span className="progress-label">
                  Workflow progress: Step 1 of 3
                </span>
              </div>

              <button className="resume-button">
                Resume Workspace →
              </button>
            </div>
          </section>

          <div className="dashboard-footer">
            SYNCORA · Never lose your workflow.
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="login-page">
      <div className="login-container">

        <div className="brand">
          <div className="brand-icon">S</div>
          <h1>SYNCORA</h1>
        </div>

        <p className="tagline">
          Never lose your workflow. Resume exactly where you left off.
        </p>

        <div className="login-card">
          <h2>Welcome back</h2>
          <p className="subtitle">
            Sign in to continue your workspace.
          </p>

          <form onSubmit={(event) => {
            event.preventDefault()
            setIsLoggedIn(true)
          }}>
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              placeholder="Enter your email"
              required
            />

            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              placeholder="Enter your password"
              required
            />

            <button type="submit">Sign in</button>
          </form>

          <p className="signup-text">
            Your work deserves to be remembered.
          </p>
        </div>

        <p className="footer-text">
          SYNCORA · Your workflow, always in sync.
        </p>

      </div>
    </div>
  )
}

export default App
