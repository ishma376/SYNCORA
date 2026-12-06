import { useEffect, useRef, type CSSProperties, type MouseEvent } from 'react'
import {
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  Smartphone,
  Clock,
  Laptop,
  Lock,
  CircleCheck
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import { Asterisk, BrandLogo } from './components/BrandMark'
import './App.css'

const TICKER = ['SYNC', 'RECOVER', 'RESUME', 'CONTINUE', 'REMEMBER', 'PROTECT']

function App() {
  const navigate = useNavigate()
  const sceneRef = useRef<HTMLDivElement>(null)
  const stackRef = useRef<HTMLDivElement>(null)

  /* 3D tilt for the monitor scene (follows the mouse) */
  function handleSceneMove(event: MouseEvent<HTMLDivElement>) {
    const el = sceneRef.current
    if (!el) return
    const box = el.getBoundingClientRect()
    const x = (event.clientX - box.left) / box.width - 0.5
    const y = (event.clientY - box.top) / box.height - 0.5
    el.style.setProperty('--ry', `${-16 + x * 14}deg`)
    el.style.setProperty('--rx', `${6 - y * 10}deg`)
  }

  function handleSceneLeave() {
    const el = sceneRef.current
    if (!el) return
    el.style.setProperty('--ry', '-16deg')
    el.style.setProperty('--rx', '6deg')
  }

  /* Reveal-on-scroll */
  useEffect(() => {
    const items = document.querySelectorAll('.reveal')
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in')
            observer.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.15 }
    )
    items.forEach((item) => observer.observe(item))
    return () => observer.disconnect()
  }, [])

  /* Overlapping tabs: earlier cards sink back as the next one slides over */
  useEffect(() => {
    const container = stackRef.current
    if (!container) return
    const cards = Array.from(
      container.querySelectorAll<HTMLElement>('.stack-card')
    )
    let frame = 0

    function update() {
      cards.forEach((card, index) => {
        const next = cards[index + 1]
        if (!next) return
        const stuckTop = parseFloat(getComputedStyle(card).top) || 0
        const distance = next.getBoundingClientRect().top - stuckTop
        const height = card.offsetHeight || 1
        const progress = Math.min(Math.max(1 - distance / height, 0), 1)
        card.style.transform = `scale(${1 - progress * 0.06})`
        card.style.filter = `brightness(${1 - progress * 0.22})`
      })
      frame = 0
    }

    function onScroll() {
      if (!frame) frame = requestAnimationFrame(update)
    }

    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [])

  const cards = [
    {
      theme: 'purple',
      no: '01',
      tab: 'REAL-TIME SYNC',
      icon: <RefreshCw size={26} />,
      title: 'Real-time Sync',
      text: 'Keep your workspace updated across every connected device the moment something changes.',
      points: ['Live updates over a secure channel', 'Conflict detection built in', 'Works offline, syncs when back']
    },
    {
      theme: 'orange',
      no: '02',
      tab: 'SMART RECOVERY',
      icon: <Clock size={26} />,
      title: 'Smart Recovery',
      text: 'Return to your previous session without losing a single step of progress.',
      points: ['Restores tab, step and unsaved notes', 'Recovers dashboard components', 'Resume with one click']
    },
    {
      theme: 'lilac',
      no: '03',
      tab: 'CROSS-DEVICE ACCESS',
      icon: <Smartphone size={26} />,
      title: 'Cross-device Access',
      text: 'Start on one device and continue your workflow from another, exactly where you stopped.',
      points: ['Each device remembered', 'Seamless hand-over between screens', 'Same workspace everywhere']
    },
    {
      theme: 'yellow',
      no: '04',
      tab: 'SECURE WORKSPACE',
      icon: <ShieldCheck size={26} />,
      title: 'Secure Workspace',
      text: 'Access your workspace through your registered account. Your progress stays yours.',
      points: ['Account-protected sessions', 'Token based authentication', 'Private by default']
    }
  ]

  return (
    <div className="landing-page">
      {/* ================= NAV ================= */}
      <nav className="landing-nav">
        <BrandLogo tone="dark" />

        <div className="nav-links">
          <a href="#features">Features</a>
          <a href="#cta">Get started</a>
        </div>

        <div className="nav-actions">
          <button className="sy-btn sy-btn--white sy-btn--sm" onClick={() => navigate('/auth')}>
            Sign in
          </button>
          <button className="sy-btn sy-btn--purple sy-btn--sm" onClick={() => navigate('/auth')}>
            Get started <ArrowRight size={16} />
          </button>
        </div>
      </nav>

      <main>
        {/* ================= HERO ================= */}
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
              Continue exactly where you left off. SYNCORA remembers your
              workspace, saves your progress, and helps you recover unfinished
              work across devices.
            </p>

            <div className="hero-actions">
              <button className="sy-btn sy-btn--lg" onClick={() => navigate('/auth')}>
                Create your account <ArrowRight size={18} />
              </button>
              <button className="sy-btn sy-btn--lg sy-btn--white" onClick={() => navigate('/auth')}>
                Sign in
              </button>
            </div>

            <div className="hero-stats">
              <div><strong>24/7</strong><span>Progress saved</span></div>
              <div><strong>3+</strong><span>Devices in sync</span></div>
              <div><strong>0</strong><span>Work lost</span></div>
            </div>
          </div>

          {/* ---------- 3D retro monitors ---------- */}
          <div className="hero-visual">
            <div className="scene-watermark">SYNC</div>
            <Asterisk className="scene-asterisk" size={120} />

            <div
              className="scene"
              ref={sceneRef}
              onMouseMove={handleSceneMove}
              onMouseLeave={handleSceneLeave}
            >
              <div className="rig">
                {/* top monitor */}
                <div className="crt crt-top">
                  <div className="crt-back"></div>
                  <div className="crt-front">
                    <div className="crt-screen screen-orange">
                      <div className="screen-kicker"><Asterisk size={12} /> SYNCORA</div>
                      <div className="screen-title">RESUME<br />WHERE YOU<br />STOPPED</div>
                      <div className="screen-bar"><i></i></div>
                    </div>
                    <div className="crt-controls">
                      <span className="crt-brand">SYN</span>
                      <span className="crt-knob"></span>
                      <span className="crt-led"></span>
                    </div>
                  </div>
                </div>

                {/* bottom monitor */}
                <div className="crt crt-bottom">
                  <div className="crt-back"></div>
                  <div className="crt-front">
                    <div className="crt-screen screen-yellow">
                      <div className="screen-title dark">THINGS KEEP<br />HAPPENING HERE</div>
                      <div className="screen-tiles">
                        <b className="t-purple"><em>Dashboard</em></b>
                        <b className="t-orange"><em>Reports</em></b>
                        <b className="t-lilac"><em>Notes</em></b>
                      </div>
                      <div className="screen-pill">Open workspace</div>
                    </div>
                    <div className="crt-controls">
                      <span className="crt-brand">SYN</span>
                      <span className="crt-knob"></span>
                      <span className="crt-led"></span>
                    </div>
                  </div>
                </div>

                {/* base unit */}
                <div className="pc-base">
                  <div className="pc-vents"><i></i><i></i><i></i><i></i><i></i><i></i></div>
                  <div className="pc-drive"><span></span></div>
                </div>
              </div>

              <div className="floating-label label-top">
                <span className="live-dot"></span>
                Workspace synchronized
              </div>
              <div className="floating-label label-bottom">
                <ShieldCheck size={18} />
                Progress safely saved
              </div>
            </div>
          </div>
        </section>

        {/* ================= TICKER ================= */}
        <div className="ticker" aria-hidden="true">
          <div className="ticker-track">
            {[...TICKER, ...TICKER, ...TICKER, ...TICKER].map((word, index) => (
              <span key={index}>
                {word}
                <Asterisk size={22} />
              </span>
            ))}
          </div>
        </div>

        {/* ================= OVERLAPPING TABS ================= */}
        <section className="features-section" id="features">
          <div className="features-heading reveal">
            <span>WHY SYNCORA?</span>
            <h2>Never start from zero again.</h2>
            <p>Your unfinished work deserves to be saved, synchronized, and restored.</p>
          </div>

          <div className="stack" ref={stackRef}>
            {cards.map((card, index) => (
              <article
                key={card.no}
                className={`stack-card theme-${card.theme}`}
                style={{ '--i': index } as CSSProperties}
              >
                <div className="stack-tab">
                  <b>{card.no}</b> {card.tab}
                </div>

                <div className="stack-body">
                  <div className="stack-text">
                    <div className="stack-icon">{card.icon}</div>
                    <h3>{card.title}</h3>
                    <p>{card.text}</p>
                    <ul>
                      {card.points.map((point) => (
                        <li key={point}>
                          <CircleCheck size={18} /> {point}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="stack-art" aria-hidden="true">
                    <div className="mini-window">
                      <div className="mini-top"><i></i><i></i><i></i></div>
                      <div className="mini-rows">
                        <span style={{ width: '82%' }}></span>
                        <span style={{ width: '64%' }}></span>
                        <span style={{ width: '90%' }}></span>
                        <span style={{ width: '48%' }}></span>
                      </div>
                      <div className="mini-chip">{card.icon}</div>
                    </div>
                    <div className="mini-window back"></div>
                    <Asterisk className="stack-star" size={70} />
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* ================= CTA ================= */}
        <section className="cta-section" id="cta">
          <div className="cta-card reveal">
            <Asterisk className="cta-star" size={150} />
            <h2>Ready to pick up where you left off?</h2>
            <p>Create your account and let SYNCORA remember the rest.</p>
            <div className="hero-actions center">
              <button className="sy-btn sy-btn--lg" onClick={() => navigate('/auth')}>
                Create your account <ArrowRight size={18} />
              </button>
              <button className="sy-btn sy-btn--lg sy-btn--yellow" onClick={() => navigate('/auth')}>
                <Laptop size={18} /> Sign in
              </button>
            </div>
            <small><Lock size={13} /> Your workspace. Your progress. Always remembered.</small>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <BrandLogo tone="light" />
        <p>Never lose your workflow. Resume exactly where you left off.</p>
        <small>© 2026 SYNCORA. All rights reserved.</small>
      </footer>
    </div>
  )
}

export default App
