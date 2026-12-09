// "Invitá a tus amigos": el link del Sudokazo para copiar, mandar por WhatsApp o compartir (como en el Trucazo).
import { useEffect, useState } from 'react'
import { formatPoints, rankOf } from '../levels.js'
import Icon from './Icon.jsx'

const SITE = 'https://elsudokazo.com'

function inviteText(stats) {
  const rank = rankOf(stats)
  return stats.points
    ? `Estoy jugando al Sudokazo: voy por el rango ${rank.label} con ${formatPoints(stats.points)} puntos. ¿Te animás a superarme?`
    : 'Estoy jugando al Sudokazo, sudoku con ranking. ¿Te animás?'
}

export default function ShareSheet({ stats, onClose }) {
  const [copied, setCopied] = useState(false)
  const text = inviteText(stats)

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(SITE)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* sin portapapeles */
    }
  }
  const share = () => navigator.share({ title: 'Sudokazo', text, url: SITE }).catch(() => {})

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog dark-dialog share-sheet" role="dialog" aria-modal="true" aria-labelledby="share-title" onClick={(e) => e.stopPropagation()}>
        <button className="notif-close dialog-close" onClick={onClose} aria-label="Cerrar">
          ×
        </button>
        <span className="share-icon" aria-hidden="true">
          <Icon name="users" size={40} strokeWidth={1.8} />
        </span>
        <h3 id="share-title">Invitá a tus amigos</h3>
        <p className="muted">Mandales el link y desafialos a superar tus tiempos en el ranking.</p>
        <div className="invite-link">
          <span>{SITE.replace('https://', '')}</span>
          <button className="btn btn-ghost btn-small" onClick={copy}>
            <Icon name={copied ? 'check' : 'copy'} size={18} strokeWidth={2} /> {copied ? 'Copiado' : 'Copiar'}
          </button>
        </div>
        <div className="invite-actions">
          <a className="btn btn-whatsapp" href={`https://wa.me/?text=${encodeURIComponent(`${text} ${SITE}`)}`} target="_blank" rel="noreferrer">
            <Icon name="whatsapp" size={20} strokeWidth={1.9} /> WhatsApp
          </a>
          {navigator.share && (
            <button className="btn btn-primary" onClick={share}>
              <Icon name="share" size={20} strokeWidth={1.9} /> Compartir
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
