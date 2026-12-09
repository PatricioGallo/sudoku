// Los rangos y cuántos puntos pide cada uno, con tu progreso al próximo. Se abre tocando tu rango.
import { useEffect } from 'react'
import { RANKS, formatPoints, nextRank, rankOf, totalPoints } from '../levels.js'

export default function RanksDialog({ stats, onClose }) {
  const rank = rankOf(stats)
  const points = totalPoints(stats)
  const next = nextRank(stats)

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog dark-dialog ranks-dialog" role="dialog" aria-modal="true" aria-labelledby="ranks-title" onClick={(e) => e.stopPropagation()}>
        <button className="notif-close dialog-close" onClick={onClose} aria-label="Cerrar">
          ×
        </button>
        <h3 id="ranks-title">Tu rango</h3>
        <span className={`rank-badge rk-${rank.id}`}>Rango {rank.label}</span>
        <p className="points-total">
          <b>{formatPoints(points)}</b> puntos
        </p>
        {next ? (
          <>
            <span className="unlock-bar big" aria-hidden="true">
              <i style={{ width: `${Math.max(2, next.ratio * 100)}%` }} />
            </span>
            <p className="panel-note">
              Te faltan {formatPoints(next.missing)} puntos para {next.next.label}. Sumás más jugando niveles altos, rápido y
              sin errores ni pistas.
            </p>
          </>
        ) : (
          <p className="panel-note">Sos Leyenda, el rango más alto. Ahora, a sumar puntos bajando tus tiempos.</p>
        )}
        <ol className="ladder">
          {RANKS.map((r) => {
            const reached = points >= r.points
            return (
              <li key={r.id} className={`step rk-${r.id} ${reached ? 'is-open' : ''} ${r.id === rank.id ? 'is-rank' : ''}`}>
                <span className="step-dot" aria-hidden="true">
                  {reached ? '' : '🔒'}
                </span>
                <span className="step-name">{r.label}</span>
                <span className="step-info">{r.points ? `${formatPoints(r.points)} pts` : 'Inicio'}</span>
              </li>
            )
          })}
        </ol>
        <button className="btn btn-primary" onClick={onClose}>
          Listo
        </button>
      </div>
    </div>
  )
}
