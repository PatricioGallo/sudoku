import { useEffect, useState } from 'react'
import * as api from '@api'
import { generate, LEVELS } from './sudoku/generator.js'
import { loadProgress, saveProgress } from './progress.js'
import { formatTime } from './format.js'
import { cachedProfile, cacheProfile, flushPending, isOffline, pendingResults } from './offline.js'
import { useStats } from './levels.js'
import Login from './components/Login.jsx'
import Menu from './components/Menu.jsx'
import Game from './components/Game.jsx'
import Profile from './components/Profile.jsx'
import Logo from './components/Logo.jsx'
import Avatar from './components/Avatar.jsx'
import Demo from './components/Demo.jsx'
import Settings from './components/Settings.jsx'
import Contact from './components/Contact.jsx'
import PlayerProfile, { PlayerContext } from './components/PlayerProfile.jsx'

/** Si Google o Supabase devolvieron un error en la dirección, lo toma y limpia la dirección. */
function takeAuthError() {
  const params = new URLSearchParams(window.location.search + '&' + window.location.hash.slice(1))
  const desc = params.get('error_description') || params.get('error')
  if (!desc) return ''
  window.history.replaceState(null, '', window.location.pathname)
  const msg = desc.replace(/\+/g, ' ')
  if (/access_denied|cancel/i.test(msg)) return ''
  return 'No se pudo entrar con Google. Probá de nuevo.'
}
const authError = takeAuthError()

/** ¿Pidió abrir el contacto (?contacto, desde la página de privacidad)? Lo saca de la dirección. */
function takeContactLink() {
  const params = new URLSearchParams(window.location.search)
  if (!params.has('contacto')) return false
  window.history.replaceState(null, '', window.location.pathname)
  return true
}
const wantsContact = takeContactLink()

export default function App() {
  const [user, setUser] = useState(undefined) // undefined = cargando
  const [profile, setProfile] = useState(null)
  const [view, setView] = useState(wantsContact ? 'contact' : 'menu') // menu | game | profile | settings | contact | player
  const [player, setPlayer] = useState(null) // perfil de otro jugador: { id, back }
  const [contactBack, setContactBack] = useState('profile')
  const [game, setGame] = useState(null) // partida actual con su progreso
  const [pendingLevel, setPendingLevel] = useState(null) // pedir confirmación
  const [online, setOnline] = useState(!isOffline())
  const [pendingCount, setPendingCount] = useState(0)
  const [dataVersion, setDataVersion] = useState(0) // refresca rankings al sincronizar
  const [generating, setGenerating] = useState(null) // nivel que se está armando
  const [statsVersion, setStatsVersion] = useState(0)
  // Sin cuenta: 'login' | 'demo' (partida de prueba) | 'signup' (terminó la prueba y quiere registrarse) | 'contact'
  const [guest, setGuest] = useState(wantsContact ? 'contact' : 'login')
  const stats = useStats(user?.id, dataVersion + statsVersion)

  // Sin conexión, la sesión puede no validarse: seguimos con el último perfil usado
  const offlineUser = () => {
    const p = cachedProfile()
    return isOffline() && p ? { id: p.id } : null
  }

  useEffect(() => {
    if (!api.configured) return
    const timeout = new Promise((r) => setTimeout(() => r(null), 5000))
    Promise.race([api.getSessionUser().catch(() => null), timeout]).then((u) => setUser(u ?? offlineUser()))
    return api.onAuthChange((u) => setUser((prev) => u ?? (prev && offlineUser()) ?? null))
  }, [])

  useEffect(() => {
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [])

  const userId = user?.id
  useEffect(() => {
    if (!userId) {
      setProfile(null)
      if (user !== undefined) setView('menu') // al cerrar sesión (no al cargar: puede venir de ?contacto)
      setGame(null)
      return
    }
    setGuest('login') // al cerrar sesión vuelve a la entrada normal
    setGame(loadProgress(userId))
    api
      .getProfile(userId)
      .then((p) => {
        updateProfile(p)
        if (p) api.migrateLocal(p.id, p.username)
      })
      .catch(() => {
        const p = cachedProfile()
        if (p?.id === userId) setProfile(p)
      })
  }, [userId])

  // Subir partidas jugadas sin conexión apenas vuelve internet
  const sync = () => {
    if (!userId) return
    setPendingCount(pendingResults(userId).length)
    flushPending(userId).then((n) => {
      setPendingCount(pendingResults(userId).length)
      if (n) setDataVersion((v) => v + 1)
    })
  }
  useEffect(() => {
    if (!userId || !online) return
    sync()
    const onVisible = () => document.visibilityState === 'visible' && sync()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [userId, online]) // eslint-disable-line react-hooks/exhaustive-deps

  const updateProfile = (p) => {
    setProfile(p)
    cacheProfile(p)
  }

  const inProgress = game && !game.won ? game : null

  const begin = (level) => {
    setPendingLevel(null)
    setGenerating(level)
    // Dejar que se pinte el aviso: los niveles altos tardan un momento en armarse
    setTimeout(() => {
      const g = { ...generate(level), id: Date.now() }
      setGame(g)
      saveProgress(userId, g)
      setGenerating(null)
      setView('game')
    }, 60)
  }

  const requestNew = (level) => {
    if (inProgress) setPendingLevel(level)
    else begin(level)
  }

  const onProgress = (g) => {
    setGame(g)
    saveProgress(userId, g)
  }

  // Tocar a un jugador en un ranking: su perfil (el tuyo, si sos vos). "Volver" regresa a donde estabas.
  const openPlayer = (id) => {
    if (id === userId) return setView('profile')
    setPlayer({ id, back: view === 'player' ? player?.back ?? 'menu' : view })
    setView('player')
    window.scrollTo(0, 0)
  }

  const goMenu = () => {
    if (game?.won) setGame(null)
    setView('menu')
  }

  if (!api.configured) return <SetupNeeded />
  if (user === undefined || (user && !profile)) return <Splash />
  if (!user) {
    if (guest === 'demo') return <Demo onExit={() => setGuest('login')} onSignup={() => setGuest('signup')} />
    if (guest === 'contact')
      return (
        <div className="screen">
          <Contact onBack={() => setGuest('login')} />
        </div>
      )
    return (
      <Login
        key={guest}
        initialError={authError}
        startMode={guest === 'signup' ? 'signup' : 'login'}
        onDemo={() => setGuest('demo')}
        onContact={() => setGuest('contact')}
      />
    )
  }

  return (
    <PlayerContext.Provider value={openPlayer}>
    <div className="screen app">
      <header className="topbar">
        <button className="brand" onClick={goMenu} aria-label="Ir al inicio">
          <Logo size="small" />
          <span className="wordmark">Sudokazo</span>
        </button>
        <button
          className={['profile', 'settings', 'contact'].includes(view) ? 'me is-active' : 'me'}
          onClick={() => setView('profile')}
          aria-label="Mi perfil"
        >
          <Avatar profile={profile} size={38} />
        </button>
      </header>

      {(!online || pendingCount > 0) && (
        <div className={online ? 'netbar is-syncing' : 'netbar'} role="status">
          {!online
            ? `Sin conexión. Podés seguir jugando${pendingCount ? `; ${pendingCount} ${pendingCount === 1 ? 'partida se sube' : 'partidas se suben'} cuando vuelva internet` : ' y tus tiempos se suben cuando vuelva internet'}.`
            : `Subiendo ${pendingCount} ${pendingCount === 1 ? 'partida jugada' : 'partidas jugadas'} sin conexión…`}
        </div>
      )}

      {view === 'game' && game ? (
        <Game
          key={game.id}
          game={game}
          profile={profile}
          onProgress={onProgress}
          onQueued={() => setPendingCount(pendingResults(userId).length)}
          onFinished={() => setStatsVersion((v) => v + 1)}
          stats={stats}
          onNewGame={() => begin(game.level)}
          onExit={goMenu}
        />
      ) : view === 'profile' ? (
        <Profile
          profile={profile}
          stats={stats}
          onChange={updateProfile}
          statsVersion={dataVersion + statsVersion}
          onSettings={() => setView('settings')}
          onContact={() => (setContactBack('profile'), setView('contact'))}
          onBack={() => setView(inProgress ? 'game' : 'menu')}
        />
      ) : view === 'player' && player ? (
        <PlayerProfile key={player.id} userId={player.id} onBack={() => setView(player.back)} />
      ) : view === 'settings' ? (
        <Settings profile={profile} onProfile={updateProfile} onBack={() => setView('profile')} onContact={() => (setContactBack('settings'), setView('contact'))} />
      ) : view === 'contact' ? (
        <Contact profile={profile} onBack={() => setView(contactBack)} />
      ) : (
        <Menu key={dataVersion} profile={profile} stats={stats} current={inProgress} onResume={() => setView('game')} onStart={requestNew} />
      )}

      {generating && (
        <div className="dialog-backdrop">
          <div className="generating" role="status">
            <Logo size="small" />
            <span>Armando un tablero {LEVELS[generating].label.toLowerCase()}…</span>
          </div>
        </div>
      )}

      {pendingLevel && inProgress && (
        <div className="dialog-backdrop" onClick={() => setPendingLevel(null)}>
          <div className="dialog" role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h3>¿Empezar una partida nueva?</h3>
            <p>
              Tenés una partida de {LEVELS[inProgress.level].label} en curso ({formatTime(inProgress.seconds ?? 0)}). Si
              empezás {pendingLevel === inProgress.level ? 'otra' : 'una'} de {LEVELS[pendingLevel].label}, la
              anterior se cierra y no cuenta para el ranking.
            </p>
            <div className="dialog-actions">
              <button className="btn btn-primary" onClick={() => begin(pendingLevel)}>
                Empezar {LEVELS[pendingLevel].label}
              </button>
              <button
                className="btn btn-ghost"
                onClick={() => {
                  setPendingLevel(null)
                  setView('game')
                }}
              >
                Seguir la anterior
              </button>
              <button className="btn-text" onClick={() => setPendingLevel(null)}>
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
    </PlayerContext.Provider>
  )
}

function Splash() {
  return (
    <div className="screen splash">
      <Logo />
    </div>
  )
}

function SetupNeeded() {
  return (
    <div className="screen splash">
      <Logo />
      <p className="tagline">Falta conectar la base de datos. Completá SUPABASE_URL y SUPABASE_ANON_KEY en src/config.js.</p>
    </div>
  )
}
