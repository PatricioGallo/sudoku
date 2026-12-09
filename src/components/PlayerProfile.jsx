// Perfil de un jugador (se abre tocándolo en el ranking): foto, nombre, rango, bio, redes y niveles.
import { createContext, useContext, useEffect, useState } from 'react'
import * as api from '@api'
import { displayName } from '../api/shared.js'
import { profileLinks } from '../profileLinks.js'
import { LEVELS } from '../sudoku/generator.js'
import { LEVEL_ORDER, buildStats, formatPoints, rankForPoints } from '../levels.js'
import { formatTime } from '../format.js'
import Avatar from './Avatar.jsx'
import Icon from './Icon.jsx'

/** Abre el perfil de un jugador desde cualquier ranking: openPlayer(userId). */
export const PlayerContext = createContext(null)
export const useOpenPlayer = () => useContext(PlayerContext)

/** Props para que una fila del ranking abra el perfil de ese jugador. */
export function playerRowProps(openPlayer, userId) {
  if (!openPlayer || !userId) return {}
  return {
    role: 'button',
    tabIndex: 0,
    onClick: () => openPlayer(userId),
    onKeyDown: (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), openPlayer(userId)),
  }
}

/** Bio y redes (las ve todo el mundo). */
export function ProfileExtras({ profile }) {
  const links = profileLinks(profile)
  if (!profile.sudoku_bio && !links.length) return null
  return (
    <section className="profile-extras">
      {profile.sudoku_bio && <p className="bio">{profile.sudoku_bio}</p>}
      {links.length > 0 && (
        <div className="social-links">
          {links.map((l) => (
            <a
              key={l.id}
              className="social-link"
              href={l.href}
              target="_blank"
              rel="noopener noreferrer nofollow"
              aria-label={`${l.label}: ${l.text}`}
            >
              <Icon name={l.icon} size={16} strokeWidth={2} />
              <span>{l.text}</span>
            </a>
          ))}
        </div>
      )}
    </section>
  )
}

export default function PlayerProfile({ userId, me, onClose }) {
  const [profile, setProfile] = useState(null)
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    api
      .getProfile(userId)
      .then((p) => alive && setProfile(p))
      .catch((e) => alive && setError(e.message))
    api
      .myResults(userId)
      .then((rows) => alive && setStats(buildStats(rows)))
      .catch(() => alive && setStats(buildStats([])))
    return () => {
      alive = false
    }
  }, [userId])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const isMe = userId === me
  const hidden = profile?.sudoku_private && !isMe
  const rank = stats && rankForPoints(stats.points)

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog player-sheet" role="dialog" aria-modal="true" aria-label="Perfil del jugador" onClick={(e) => e.stopPropagation()}>
        <button className="notif-close player-close" onClick={onClose} aria-label="Cerrar">
          ×
        </button>
        {error ? (
          <p className="form-error">{error}</p>
        ) : !profile ? (
          <p className="muted">Cargando…</p>
        ) : (
          <>
            <section className="profile-hero">
              <Avatar profile={profile} size={88} />
              <h2>{displayName(profile)}</h2>
              <p className="handle">@{profile.username}</p>
              {rank && (
                <span className={`rank-badge rk-${rank.id}`}>
                  Rango {rank.label}, {formatPoints(stats.points)} pts
                </span>
              )}
              <ProfileExtras profile={profile} />
            </section>

            {hidden ? (
              <p className="player-private">
                <Icon name="lock" size={18} strokeWidth={2} /> Perfil privado: sus niveles solo los ve {profile.first_name || profile.username}.
              </p>
            ) : (
              stats && (
                <ol className="ladder">
                  {LEVEL_ORDER.map((key) => {
                    const st = stats.levels[key]
                    return (
                      <li key={key} className={`step step-${key} ${st ? 'is-open' : ''}`}>
                        <span className="step-dot" aria-hidden="true" />
                        <span className="step-name">{LEVELS[key].label}</span>
                        <span className="step-info">
                          {st ? `${st.wins} ${st.wins === 1 ? 'ganada' : 'ganadas'}, mejor ${formatTime(st.best)}` : 'Sin partidas'}
                        </span>
                      </li>
                    )
                  })}
                </ol>
              )
            )}
          </>
        )}
      </div>
    </div>
  )
}
