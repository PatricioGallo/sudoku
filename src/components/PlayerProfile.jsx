// Perfil de un jugador, armado como en el Trucazo: nombre, bio y redes, rango con su puesto en el ranking,
// estadísticas y niveles. Las piezas se usan también en tu propio perfil.
import { createContext, useContext, useEffect, useState } from 'react'
import * as api from '@api'
import { displayName } from '../api/shared.js'
import { profileLinks } from '../profileLinks.js'
import { LEVELS } from '../sudoku/generator.js'
import { LEVEL_ORDER, RANKS, buildStats, formatPoints, isUnlocked, nextRank, rankOf, unlockProgress } from '../levels.js'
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

/** Puesto del jugador en el ranking por puntos (null si todavía no sumó). */
export function useRankPosition(userId, version = 0) {
  const [pos, setPos] = useState(undefined) // undefined = cargando
  useEffect(() => {
    let alive = true
    api
      .pointsRanking(1000)
      .then((rows) => {
        const i = rows.findIndex((r) => r.user_id === userId)
        if (alive) setPos(i >= 0 ? i + 1 : null)
      })
      .catch(() => alive && setPos(null))
    return () => {
      alive = false
    }
  }, [userId, version])
  return pos
}

/** Nombre completo y usuario. */
export function PlayerHeader({ profile }) {
  return (
    <div className="player-head">
      <h2 className="page-title center">{displayName(profile)}</h2>
      <p className="muted center player-sub">@{profile.username}</p>
    </div>
  )
}

/** Bio y redes (lo que cada uno carga en Configuración → Perfil). */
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

/** Rango, puntos, puesto en el ranking y cuánto falta para el próximo. Tocándolo se ven todos los rangos. */
export function RankPanel({ stats, pos, onOpenRanks }) {
  const rank = rankOf(stats)
  const next = nextRank(stats)
  const idx = RANKS.findIndex((r) => r.id === rank.id)
  const Tag = onOpenRanks ? 'button' : 'section'
  return (
    <Tag className={`panel rank-panel rk-${rank.id}`} {...(onOpenRanks ? { type: 'button', onClick: onOpenRanks } : {})}>
      <span className="rank-medal" aria-hidden="true">
        <Icon name="trophy" size={34} strokeWidth={1.6} />
      </span>
      <span className="rank-info">
        <span className="muted small">
          Rango {idx + 1} de {RANKS.length}
        </span>
        <b className="rank-name">{rank.label}</b>
        <span className="rank-points">
          {formatPoints(stats.points)} puntos
          {pos ? (
            <span className="world-chip">
              <Icon name="globe" size={14} strokeWidth={2.2} /> Ranking #{pos}
            </span>
          ) : null}
        </span>
        {next ? (
          <>
            <span className="level-bar">
              <i style={{ transform: `scaleX(${next.ratio})` }} />
            </span>
            <span className="muted small">
              Faltan {formatPoints(next.missing)} para {next.next.label}
            </span>
          </>
        ) : (
          <span className="muted small">¡Llegaste a Leyenda, el rango más alto!</span>
        )}
      </span>
      {onOpenRanks && (
        <span className="rank-more" aria-hidden="true">
          ›
        </span>
      )}
    </Tag>
  )
}

/** Resueltos, sin errores, sin pistas, nivel más alto, niveles abiertos y ranking. */
export function StatsGrid({ stats, pos, hidden = false }) {
  if (hidden)
    return (
      <section className="stats-grid is-private">
        <p className="muted center">
          <Icon name="lock" size={16} strokeWidth={2.2} /> Perfil privado: sus estadísticas solo las ve esta persona.
        </p>
      </section>
    )
  const top = [...LEVEL_ORDER].reverse().find((k) => stats.levels[k])
  const open = LEVEL_ORDER.filter((k) => isUnlocked(k, stats)).length
  const items = [
    ['Resueltos', stats.wins],
    ['Sin errores', stats.clean],
    ['Sin pistas', stats.noHints],
    ['Nivel más alto', top ? LEVELS[top].label : '—'],
    ['Niveles abiertos', `${open}/${LEVEL_ORDER.length}`],
    ['Ranking', pos ? `#${pos}` : '—'],
  ]
  return (
    <section className="stats-grid" aria-label="Estadísticas">
      {items.map(([label, value]) => (
        <div key={label} className="stat">
          <b>{value}</b>
          <span>{label}</span>
        </div>
      ))}
    </section>
  )
}

/** Cada nivel: ganadas y mejor tiempo (o cuánto falta para desbloquearlo). */
export function LevelsList({ stats, title = 'Niveles', showLocks = false }) {
  return (
    <section className="panel">
      <h3>{title}</h3>
      <ol className="ladder">
        {LEVEL_ORDER.map((key) => {
          const open = isUnlocked(key, stats)
          const st = stats.levels[key]
          const prog = unlockProgress(key, stats)
          const locked = showLocks && !open
          return (
            <li key={key} className={`step step-${key} ${locked ? '' : 'is-open'}`}>
              <span className="step-dot" aria-hidden="true">
                {locked ? '🔒' : ''}
              </span>
              <span className="step-name">{LEVELS[key].label}</span>
              <span className="step-info">
                {locked
                  ? `${prog.done}/${prog.need} en ${LEVELS[prog.from].label}`
                  : st
                    ? `${st.wins} ${st.wins === 1 ? 'ganada' : 'ganadas'}, mejor ${formatTime(st.best)}`
                    : 'Sin partidas'}
              </span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

/** Perfil de otro jugador (página completa, como en el Trucazo). */
export default function PlayerProfile({ userId, onBack }) {
  const [profile, setProfile] = useState(null)
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')
  const pos = useRankPosition(userId)

  useEffect(() => {
    let alive = true
    setProfile(null)
    setStats(null)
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

  const hidden = Boolean(profile?.sudoku_private)

  return (
    <main className="profile player-profile">
      <button className="back" onClick={onBack}>
        ‹ Volver
      </button>
      {!profile || !stats ? (
        <p className="muted">{error || 'Cargando…'}</p>
      ) : (
        <>
          <span className="profile-photo">
            <Avatar profile={profile} size={112} />
          </span>
          <PlayerHeader profile={profile} />
          <ProfileExtras profile={profile} />
          <RankPanel stats={stats} pos={pos} />
          <StatsGrid stats={stats} pos={pos} hidden={hidden} />
          {!hidden && <LevelsList stats={stats} />}
        </>
      )}
    </main>
  )
}
