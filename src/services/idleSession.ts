const IDLE_TIMEOUT_MS = 300_000
const LAST_API_ACTIVITY_KEY = 'last_api_activity'
const SESSION_EXPIRED_EVENT = 'warehouse:session-expired'

let idleTimer: number | undefined

function hasSession() {
  return Boolean(localStorage.getItem('access_token') && localStorage.getItem('current_user'))
}

function clearTimer() {
  if (idleTimer !== undefined) {
    window.clearTimeout(idleTimer)
    idleTimer = undefined
  }
}

function expireIfIdle() {
  if (!hasSession()) {
    clearTimer()
    return
  }

  const lastActivity = Number(localStorage.getItem(LAST_API_ACTIVITY_KEY))
  const remaining = IDLE_TIMEOUT_MS - (Date.now() - lastActivity)
  if (Number.isFinite(lastActivity) && remaining > 0) {
    idleTimer = window.setTimeout(expireIfIdle, remaining)
    return
  }

  clearTimer()
  localStorage.removeItem('access_token')
  localStorage.removeItem('refresh_token')
  localStorage.removeItem('current_user')
  localStorage.removeItem(LAST_API_ACTIVITY_KEY)
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
}

export function startIdleSession() {
  localStorage.setItem(LAST_API_ACTIVITY_KEY, String(Date.now()))
  clearTimer()
  idleTimer = window.setTimeout(expireIfIdle, IDLE_TIMEOUT_MS)
}

export function recordForegroundApiActivity() {
  if (!hasSession()) return
  localStorage.setItem(LAST_API_ACTIVITY_KEY, String(Date.now()))
  clearTimer()
  idleTimer = window.setTimeout(expireIfIdle, IDLE_TIMEOUT_MS)
}

export function restoreIdleSession() {
  if (!hasSession()) return false

  const lastActivity = Number(localStorage.getItem(LAST_API_ACTIVITY_KEY))
  if (!Number.isFinite(lastActivity) || Date.now() - lastActivity >= IDLE_TIMEOUT_MS) {
    clearTimer()
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
    localStorage.removeItem('current_user')
    localStorage.removeItem(LAST_API_ACTIVITY_KEY)
    return false
  }

  clearTimer()
  idleTimer = window.setTimeout(expireIfIdle, IDLE_TIMEOUT_MS - (Date.now() - lastActivity))
  return true
}

export function stopIdleSession() {
  clearTimer()
  localStorage.removeItem(LAST_API_ACTIVITY_KEY)
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === LAST_API_ACTIVITY_KEY && hasSession()) {
      restoreIdleSession()
    } else if (event.key === 'current_user' && !event.newValue) {
      clearTimer()
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
    }
  })
}
