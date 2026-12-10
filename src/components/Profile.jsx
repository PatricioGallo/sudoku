// Tu perfil, armado como en el Trucazo: foto, nombre, bio y redes, rango (tocándolo se ven todos),
// estadísticas, niveles, invitar amigos y configuración.
import { useState } from 'react'
import * as api from '@api'
import Avatar from './Avatar.jsx'
import Icon from './Icon.jsx'
import MiniaSign from './MiniaSign.jsx'
import RanksDialog from './RanksDialog.jsx'
import ShareSheet from './ShareSheet.jsx'
import { LevelsList, PlayerHeader, ProfileExtras, RankPanel, StatsGrid, useRankPosition } from './PlayerProfile.jsx'

export default function Profile({ profile, stats, statsVersion = 0, onChange, onBack, onSettings, onContact }) {
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null) // { ok, text }
  const [ranksOpen, setRanksOpen] = useState(false)
  const [sharing, setSharing] = useState(false)
  const pos = useRankPosition(profile.id, statsVersion)

  const onPhoto = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    setMsg(null)
    try {
      onChange(await api.uploadAvatar(profile.id, file))
      setMsg({ ok: true, text: 'Foto actualizada.' })
    } catch (err) {
      setMsg({ ok: false, text: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="profile">
      <button className="back" onClick={onBack}>
        ‹ Volver
      </button>
      <label className="photo-btn profile-photo" aria-label="Cambiar foto de perfil">
        <Avatar profile={profile} size={112} />
        <span className="photo-badge">{busy ? '…' : <Icon name="camera" size={22} strokeWidth={2} />}</span>
        <input type="file" accept="image/*" hidden onChange={onPhoto} />
      </label>
      <PlayerHeader profile={profile} />
      <ProfileExtras profile={profile} />
      {msg && (
        <p className={msg.ok ? 'form-ok' : 'form-error'} role="status">
          {msg.text}
        </p>
      )}
      <RankPanel stats={stats} pos={pos} onOpenRanks={() => setRanksOpen(true)} />
      <StatsGrid stats={stats} pos={pos} />
      <LevelsList stats={stats} title="Tus niveles" showLocks />
      <button className="profile-invite" onClick={() => setSharing(true)}>
        <Icon name="users" size={26} strokeWidth={1.8} />
        <span>
          <b>Invitá amigos</b>
          <span className="small">Compartí el Sudokazo y desafialos a superar tus tiempos</span>
        </span>
        <span aria-hidden="true">›</span>
      </button>
      <button className="btn btn-ghost" onClick={onSettings}>
        <Icon name="gear" size={20} /> Configuración
      </button>
      <p className="credits">
        <a href="./privacidad.html">Privacidad</a>
        {onContact && (
          <>
            {' · '}
            <button type="button" className="link-btn" onClick={onContact}>
              Contacto
            </button>
          </>
        )}
      </p>
      <MiniaSign />
      {ranksOpen && <RanksDialog stats={stats} onClose={() => setRanksOpen(false)} />}
      {sharing && <ShareSheet stats={stats} onClose={() => setSharing(false)} />}
    </main>
  )
}
