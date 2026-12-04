
import { ArrowRight, ShieldCheck, RefreshCw, Smartphone, Clock } from 'lucide-react'
import './App.css'
import { useNavigate } from 'react-router-dom'

function App() {
  const navigate = useNavigate()

  return (
    <div className="landing-page">
      <nav className="landing-nav">
        <div className="landing-brand">
          <div className="brand-icon">S</div>
          <span>SYNCORA</span>
        </div>

        <div className="nav-actions">
          <button className="nav-signin" onClick={() => navigate('/auth')}>
            Sign in
          </button>
          <button className="nav-register" onClick={() => navigate('/auth')}>
            Get started <ArrowRight size={16} />
          </button>
        </div>
      </nav>

      <main>
        <section className="hero-section">
          <div className="hero-content">
            <div className="hero-tag">
              <span className="status-dot"></span>
              YOUR WORKFLOW, ALWAYS IN SYNC
            </div>

            <h1>
              Your work never stops.
              <span> Neither should you.</span>
            </h1>

            <p className="hero-description">
              Continue exactly where you left off.
              SYNCORA remembers your workspace, saves your progress,
              and helps you recover unfinished work across devices.
            </p>

            <div className="hero-actions">
              <button className="hero-primary" onClick={() => navigate('/auth')}>
                Create your account <ArrowRight size={18} />
              </button>
              <button className="hero-secondary" onClick={() => navigate('/auth')}>
                Sign in
              </button>
            </div>

            <p className="hero-note">
              Your workspace. Your progress. Always remembered.
            </p>
          </div>

          <div className="hero-visual">
            <div className="scene-glow"></div>

            <div className="floating-label label-top">
              <span className="live-dot"></span>
              Workspace synchronized
            </div>

            <div className="workspace-scene">
              <div className="back-panel"></div>

              <div className="side-panel">
                <div className="side-panel-icon">
                  <Smartphone size={19} />
                </div>
                <strong>Other device</strong>
                <span>Connected</span>
                <div className="side-device-line"></div>
                <div className="side-device-line short"></div>
              </div>

              <div className="main-3d-card">
                <div className="scene-header">
                  <div className="scene-brand">S</div>
                  <div>
                    <strong>My Workspace</strong>
                    <small>Personal dashboard</small>
                  </div>
                  <span className="scene-menu">•••</span>
                </div>

                <div className="scene-divider"></div>

                <div className="scene-welcome">
                  <span>YOUR WORKSPACE</span>
                  <h3>Welcome back!</h3>
                  <p>Pick up exactly where you stopped.</p>
                </div>

                <div className="scene-widgets">
                  <div className="scene-widget">
                    <span>Active work</span>
                    <strong>03</strong>
                    <div className="widget-line"></div>
                  </div>
                  <div className="scene-widget">
                    <span>Progress</span>
                    <strong>72%</strong>
                    <div className="widget-line progress"></div>
                  </div>
                </div>

                <div className="scene-resume">
                  <div className="resume-symbol">
                    <RefreshCw size={19} />
                  </div>
                  <div>
                    <strong>Business Dashboard</strong>
                    <small>Last saved · Just now</small>
                  </div>
                  <ArrowRight size={17} />
                </div>
              </div>

              <div className="floating-label label-bottom">
                <ShieldCheck size={18} />
                <span>Progress safely saved</span>
              </div>
            </div>
          </div>
        </section>

        <section className="features-section">
          <div className="features-heading">
            <span>WHY SYNCORA?</span>
            <h2>Never start from zero again.</h2>
            <p>
              Your unfinished work deserves to be saved,
              synchronized, and restored.
            </p>
          </div>

          <div className="features-grid">
            <article className="feature-card">
              <div className="feature-icon">
                <RefreshCw size={23} />
              </div>
              <h3>Real-time Sync</h3>
              <p>
                Keep your workspace updated across connected devices.
              </p>
            </article>

            <article className="feature-card">
              <div className="feature-icon">
                <Clock size={23} />
              </div>
              <h3>Smart Recovery</h3>
              <p>
                Return to your previous session without losing progress.
              </p>
            </article>

            <article className="feature-card">
              <div className="feature-icon">
                <Smartphone size={23} />
              </div>
              <h3>Cross-device Access</h3>
              <p>
                Continue your workflow from another device.
              </p>
            </article>

            <article className="feature-card">
              <div className="feature-icon">
                <ShieldCheck size={23} />
              </div>
              <h3>Secure Workspace</h3>
              <p>
                Access your workspace through your registered account.
              </p>
            </article>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-brand">
          <div className="brand-icon">S</div>
          <span>SYNCORA</span>
        </div>
        <p>Never lose your workflow. Resume exactly where you left off.</p>
        <small>© 2026 SYNCORA. All rights reserved.</small>
      </footer>
    </div>
  )
}

export default App
