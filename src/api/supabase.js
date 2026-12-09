// Backend real: Supabase (cuentas, ranking global y fotos).
import { createClient, FunctionRegion } from '@supabase/supabase-js'
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config.js'
import {
  normalizeUsername,
  normalizeEmail,
  validateEmail,
  validateSignUp,
  resizeImage,
  readLocalResults,
  markLocalMigrated,
} from './shared.js'

export const configured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)
const sb = configured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null

// Supabase identifica cuentas por email; los jugadores solo ven su usuario.
const EMAIL_DOMAIN = 'jugadores.sudoku-pato.app'
const toEmail = (username) => `${username}@${EMAIL_DOMAIN}`

function explain(error) {
  const msg = error?.message || ''
  if (/invalid login credentials/i.test(msg)) return 'Usuario o contraseña incorrectos.'
  if (/already registered|already exists/i.test(msg)) return 'Ese usuario ya existe. Elegí otro.'
  if (/password should be at least/i.test(msg)) return 'La contraseña tiene que tener al menos 6 caracteres.'
  if (/already linked|identity.*exists|identity_already_exists/i.test(msg))
    return 'Esa cuenta de Google ya está usada en otra cuenta.'
  if (/manual linking/i.test(msg)) return 'Todavía no se puede vincular Google. Probá más tarde.'
  if (/different from the old/i.test(msg)) return 'La contraseña nueva tiene que ser distinta de la actual.'
  if (/fetch|network/i.test(msg)) return 'Sin conexión. Revisá internet y probá de nuevo.'
  return msg || 'Algo salió mal. Probá de nuevo.'
}
const check = ({ data, error }) => {
  if (error) throw new Error(explain(error))
  return data
}

export async function getSessionUser() {
  const { data } = await sb.auth.getSession()
  return data.session?.user ?? null
}

export function onAuthChange(cb) {
  const { data } = sb.auth.onAuthStateChange((_event, session) => cb(session?.user ?? null))
  return () => data.subscription.unsubscribe()
}

export async function signIn(rawUsername, password) {
  const username = normalizeUsername(rawUsername)
  return check(await sb.auth.signInWithPassword({ email: toEmail(username), password })).user
}

export async function signUp({ username: raw, password, firstName = '', lastName = '' }) {
  const username = normalizeUsername(raw)
  const invalid = validateSignUp({ username, password, firstName, lastName })
  if (invalid) throw new Error(invalid)

  const taken = check(await sb.from('profiles').select('id').eq('username', username).maybeSingle())
  if (taken) throw new Error('Ese usuario ya existe. Elegí otro.')

  const data = check(
    await sb.auth.signUp({
      email: toEmail(username),
      password,
      options: { data: { username, first_name: firstName.trim(), last_name: lastName.trim() } },
    })
  )
  if (!data.session)
    throw new Error('La cuenta se creó, pero Supabase pide confirmar el email. Desactivá "Confirm email" en Authentication.')
  return data.user
}

export async function signOut() {
  await sb.auth.signOut()
}

// ---------- Google ----------
// Vuelve a la misma página de la app (sirve igual publicada que en pruebas locales)
const backHere = () => window.location.origin + window.location.pathname

/** Entrar (o crear la cuenta) con Google: lleva a la pantalla de Google y vuelve logueado. */
export async function signInWithGoogle() {
  check(await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: backHere() } }))
}

/** Cómo entra esta cuenta: con contraseña, con Google o con los dos. */
export async function authInfo() {
  const { data } = await sb.auth.getUser()
  const ids = data.user?.identities ?? []
  const google = ids.find((i) => i.provider === 'google')
  return {
    password: ids.some((i) => i.provider === 'email'),
    google: Boolean(google),
    googleEmail: google?.identity_data?.email ?? null,
  }
}

/** Suma Google a la cuenta actual, para después poder entrar con cualquiera de los dos. */
export async function linkGoogle() {
  check(await sb.auth.linkIdentity({ provider: 'google', options: { redirectTo: backHere() } }))
}

// ---------- Servidor (Edge Function "cuenta", la misma del Trucazo) ----------
async function server(op, payload = {}) {
  const { data, error } = await sb.functions.invoke('cuenta', { body: { op, ...payload }, region: FunctionRegion.UsWest2 })
  if (error) {
    let msg = error.message
    try {
      msg = (await error.context.json()).error ?? msg
    } catch {
      /* respuesta sin JSON */
    }
    throw new Error(explain({ message: msg }))
  }
  return data
}

// ---------- Mail de la cuenta (confirmado con código) ----------
/** Mi mail (solo lo ve el dueño) y si está confirmado. email '' si no cargó ninguno. */
export async function getMyEmail(userId) {
  const row = check(await sb.from('account_emails').select('email, verified').eq('user_id', userId).maybeSingle())
  return { email: row?.email ?? '', verified: Boolean(row?.verified) }
}
/** Manda un código para cargar o cambiar el mail de mi cuenta. */
export async function sendEmailCode(rawEmail) {
  const email = normalizeEmail(rawEmail)
  if (!email) throw new Error('Escribí tu mail.')
  const invalid = validateEmail(email)
  if (invalid) throw new Error(invalid)
  await server('email_code', { email })
  return email
}
/** Con el código, el mail queda guardado y confirmado. */
export async function confirmEmail(email, code) {
  await server('email_verify', { email: normalizeEmail(email), code })
  return { email: normalizeEmail(email), verified: true }
}

// ---------- Perfil del Sudokazo ----------
/** Biografía y redes de tu perfil (las ve todo el mundo). */
export async function updateMyBio(userId, { bio, links }) {
  return check(
    await sb.from('profiles').update({ sudoku_bio: bio || null, sudoku_links: links }).eq('id', userId).select().single()
  )
}
/** Perfil privado: tus estadísticas por nivel solo las ves vos. */
export async function setPrivate(userId, on) {
  return check(await sb.from('profiles').update({ sudoku_private: on }).eq('id', userId).select().single())
}

// ---------- Ayuda (van a las mismas tablas del Trucazo, marcados como del Sudokazo) ----------
export async function sendReport(message, context = {}) {
  const user = (await sb.auth.getUser()).data.user
  check(await sb.from('truco_reports').insert({ user_id: user?.id, message: message.trim(), context, game: 'sudokazo' }))
}
export async function sendContact({ firstName, lastName, email, message }) {
  check(await sb.rpc('sudokazo_send_contact', { p_first: firstName, p_last: lastName, p_email: email, p_message: message }))
}

export async function getProfile(userId) {
  return check(await sb.from('profiles').select('*').eq('id', userId).single())
}

export async function updateProfile(userId, { first_name, last_name }) {
  return check(
    await sb
      .from('profiles')
      .update({ first_name: first_name.trim() || null, last_name: last_name.trim() || null })
      .eq('id', userId)
      .select()
      .single()
  )
}

export async function uploadAvatar(userId, file) {
  const blob = await resizeImage(file)
  const path = `${userId}/avatar.jpg`
  check(await sb.storage.from('avatars').upload(path, blob, { upsert: true, contentType: 'image/jpeg' }))
  const url = `${sb.storage.from('avatars').getPublicUrl(path).data.publicUrl}?v=${Date.now()}`
  return check(await sb.from('profiles').update({ avatar_url: url }).eq('id', userId).select().single())
}

/** Cambia la contraseña: el servidor comprueba la actual, la cambia y avisa por mail (si tiene uno confirmado). */
export async function changePassword(_username, current, next) {
  if (next.length < 6) throw new Error('La contraseña nueva tiene que tener al menos 6 caracteres.')
  await server('password_change', { current, next })
}

export async function saveResult(userId, level, { seconds, errors, hintsUsed, created_at }) {
  const row = check(
    await sb
      .from('results')
      .insert({
        user_id: userId,
        level,
        seconds: Math.max(1, seconds),
        errors,
        hints_used: hintsUsed,
        ...(created_at ? { created_at } : {}),
      })
      .select()
      .single()
  )
  const { count } = await sb
    .from('results')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('level', level)
    .or(`seconds.lt.${row.seconds},and(seconds.eq.${row.seconds},errors.lt.${row.errors})`)
  return { id: row.id, position: (count ?? 0) + 1 }
}

export async function myRanking(userId, level, limit = 10) {
  return check(
    await sb
      .from('results')
      .select('id, seconds, errors, hints_used, created_at')
      .eq('user_id', userId)
      .eq('level', level)
      .order('seconds')
      .order('errors')
      .limit(limit)
  )
}

// Ranking de jugadores por puntos totales (calculado en la base)
export async function pointsRanking(limit = 20) {
  return check(await sb.rpc('points_ranking', { lim: limit }))
}

export async function globalRanking(level, limit = 10) {
  return check(await sb.rpc('global_ranking', { lvl: level, lim: limit }))
}

// Por nivel: mejor tiempo y cantidad de partidas ganadas
// Todas las partidas ganadas (para mejores tiempos, desbloqueos y rango)
export async function myResults(userId) {
  return check(
    await sb.from('results').select('level, seconds, errors, hints_used').eq('user_id', userId).order('seconds')
  )
}

// Sube una sola vez los tiempos que estaban guardados en este navegador.
export async function migrateLocal(userId, username) {
  const rows = readLocalResults(username)
  if (rows.length) {
    const { error } = await sb.from('results').insert(rows.map((r) => ({ ...r, user_id: userId })))
    if (error) return
  }
  markLocalMigrated(username)
}
