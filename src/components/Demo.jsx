// Partida de prueba sin cuenta: un tablero Fácil que se juega sin conexión.
// No guarda tiempos ni suma puntos; al terminar invita a crear la cuenta.
import { useState } from 'react'
import { generate } from '../sudoku/generator.js'
import { loadProgress, saveProgress } from '../progress.js'
import Game from './Game.jsx'
import Logo from './Logo.jsx'

const GUEST = 'invitado'
const DEMO_LEVEL = 'facil'

const newGame = () => ({ ...generate(DEMO_LEVEL), id: Date.now() })

export default function Demo({ onExit, onSignup }) {
  // Si dejó una prueba a medias, la retoma
  const [game, setGame] = useState(() => loadProgress(GUEST) ?? newGame())

  const onProgress = (g) => saveProgress(GUEST, g)
  const again = () => {
    const g = newGame()
    saveProgress(GUEST, g)
    setGame(g)
  }

  return (
    <div className="screen app">
      <header className="topbar">
        <button className="brand" onClick={onExit} aria-label="Volver al inicio">
          <Logo size="small" />
          <span className="wordmark">Sudokazo</span>
        </button>
        <button className="btn-text demo-signup" onClick={onSignup}>
          Crear cuenta
        </button>
      </header>
      <Game key={game.id} game={game} guest onProgress={onProgress} onNewGame={again} onExit={onExit} onSignup={onSignup} />
    </div>
  )
}
