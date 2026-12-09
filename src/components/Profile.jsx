import { useRef, useState } from 'react'
import * as api from '@api'
import Avatar from './Avatar.jsx'
import Icon from './Icon.jsx'
import { ProfileExtras } from './PlayerProfile.jsx'
import { LEVELS } from '../sudoku/generator.js'
import { LEVEL_ORDER, RANKS, formatPoints, isUnlocked, nextRank, rankOf, totalPoints, unlockProgress } from '../levels.js'
import { formatTime } from '../format.js'

export default function Profile({ profile, stats, onChange, onBack, onSettings }) {
  const fileRef = useRef(null)
  const [status, setStatus] = useState({}) // { photo: {ok|error, text} }
  const [busy, setBusy] = useState('')
  const rank = rankOf(stats)
  const points = totalPoints(stats)
  const next = nextRank(stats)

  const run = async (key, fn, okText) => {
    setBusy(key)
    setStatus((s) => ({ ...s, [key]: null }))
    try {
      await fn()
      setStatus((s) => ({ ...s, [key]: { ok: true, text: okText } }))
    } catch (e) {
      setStatus((s) => ({ ...s, [key]: { ok: false, text: e.message } }))
    } finally {
      setBusy('')
    }
  }

  const onPhoto = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    run('photo', async () => onChange(await api.uploadAvatar(profile.id, file)), 'Foto actualizada.')
  }

  const Msg = ({ k }) =>
    status[k] ? (
      <p className={status[k].ok ? 'form-ok' : 'form-error'} role="status">
        {status[k].text}
      </p>
    ) : null

  return (
    <main className="profile">
      <button className="back" onClick={onBack}>
        ‹ Volver
      </button>

      <section className="profile-hero">
        <button
          className="photo-btn"
          onClick={() => fileRef.current?.click()}
          disabled={busy === 'photo'}
          aria-label="Cambiar foto de perfil"
        >
          <Avatar profile={profile} size={112} />
          <span className="photo-badge">{busy === 'photo' ? '…' : '📷'}</span>
        </button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPhoto} />
        <h2>{[profile.first_name, profile.last_name].filter(Boolean).join(' ') || profile.username}</h2>
        <p className="handle">@{profile.username}</p>
        <span className={`rank-badge rk-${rank.id}`}>Rango {rank.label}</span>
        <Msg k="photo" />
        <ProfileExtras profile={profile} />
        <button className="btn btn-ghost btn-small profile-settings-btn" onClick={onSettings}>
          <Icon name="gear" size={18} strokeWidth={2} /> Configuración
        </button>
      </section>

      <section className="panel">
        <h3>Tu rango</h3>
        <p className="points-total">
          <b>{formatPoints(points)}</b> puntos
        </p>
        {next ? (
          <>
            <span className="unlock-bar big" aria-hidden="true">
              <i style={{ width: `${Math.max(2, next.ratio * 100)}%` }} />
            </span>
            <p className="panel-note">
              Te faltan {formatPoints(next.missing)} puntos para {next.next.label}. Sumás más jugando niveles altos,
              rápido y sin errores ni pistas.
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
                <span className="step-dot" aria-hidden="true">{reached ? '' : '🔒'}</span>
                <span className="step-name">{r.label}</span>
                <span className="step-info">{r.points ? `${formatPoints(r.points)} pts` : 'Inicio'}</span>
              </li>
            )
          })}
        </ol>
      </section>

      <section className="panel">
        <h3>Tus niveles</h3>
        <ol className="ladder">
          {LEVEL_ORDER.map((key) => {
            const open = isUnlocked(key, stats)
            const st = stats.levels[key]
            const prog = unlockProgress(key, stats)
            return (
              <li key={key} className={`step step-${key} ${open ? 'is-open' : ''}`}>
                <span className="step-dot" aria-hidden="true">{open ? '' : '🔒'}</span>
                <span className="step-name">{LEVELS[key].label}</span>
                <span className="step-info">
                  {open
                    ? st
                      ? `${st.wins} ${st.wins === 1 ? 'ganada' : 'ganadas'}, mejor ${formatTime(st.best)}`
                      : 'Sin partidas'
                    : `${prog.done}/${prog.need} en ${LEVELS[prog.from].label}`}
                </span>
              </li>
            )
          })}
        </ol>
      </section>
    </main>
  )
}
