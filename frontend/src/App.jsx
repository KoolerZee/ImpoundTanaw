import { useCallback, useEffect, useMemo, useState } from 'react'
import { api } from './api.js'

const money = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' })
const localToday = new Date()
const today = `${localToday.getFullYear()}-${String(localToday.getMonth() + 1).padStart(2, '0')}-${String(localToday.getDate()).padStart(2, '0')}`

const icons = {
  overview: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  vehicles: <><path d="M5 17h14l1.5-5-2-5h-3l-2-2H8L5 9l-2 2 2 6Z" /><circle cx="7.5" cy="17" r="2" /><circle cx="16.5" cy="17" r="2" /><path d="M5 12h14" /></>,
  violations: <><path d="M12 3 2.8 19h18.4L12 3Z" /><path d="M12 9v4m0 3h.01" /></>,
  releases: <><path d="M4 12h15m-6-6 6 6-6 6" /><path d="M5 5v14" /></>,
  search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4 4" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  arrow: <><path d="M5 12h14m-6-6 6 6-6 6" /></>,
  chevron: <path d="m9 18 6-6-6-6" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
  check: <><path d="m5 12 4 4L19 6" /></>,
  logout: <><path d="M10 17l5-5-5-5m5 5H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
  close: <><path d="m18 6-12 12M6 6l12 12" /></>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8" /><path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a14 14 0 0 1-3.1 3.8M6.2 6.2C3.5 8.1 2 12 2 12s3.5 7 10 7a10 10 0 0 0 3-.5" /></>,
}

function Icon({ name, size = 19 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{icons[name]}</svg>
}

function dateLabel(value) {
  if (!value) return '—'
  return new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })
}

function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'IT'
}

function Status({ value }) {
  const label = value === 'impounded' ? 'In impound' : value === 'paid' ? 'Ready for release' : value
  return <span className={`status status-${value}`}>{value === 'released' && <Icon name="check" size={13} />}{label}</span>
}

function Login({ onLogin, error, busy }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [passwordVisible, setPasswordVisible] = useState(false)

  function submit(event) {
    event.preventDefault()
    onLogin({ username: username.trim(), password })
  }

  return (
    <main className="login-page">
      <section className="login-story">
        <div className="brand brand-light"><span className="brand-mark"><Icon name="vehicles" size={21} /></span><span>Impound<span className="brand-accent">Tanaw</span></span></div>
        <div className="story-copy">
          <span className="eyebrow eyebrow-light">CITY IMPOUND MANAGEMENT</span>
          <h1>Clear records.<br />Fair releases.</h1>
          <p>One calm place to track every vehicle, every day held, and every peso owed.</p>
        </div>
        <div className="story-note"><span className="story-note-mark">✳</span><span>Built for the people who keep the city moving.</span></div>
        <div className="story-orbit orbit-one" /><div className="story-orbit orbit-two" />
      </section>
      <section className="login-panel">
        <div className="login-mobile-brand brand"><span className="brand-mark"><Icon name="vehicles" size={21} /></span><span>Impound<span className="brand-accent">Tanaw</span></span></div>
        <div className="login-form-wrap">
          <div className="eyebrow">WELCOME BACK</div>
          <h2>Sign in to your desk</h2>
          <p className="login-hint">Use your staff account to access the impound records.</p>
          <form onSubmit={submit} className="login-form">
            <label htmlFor="username">Username</label>
            <input id="username" value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" placeholder="e.g. officer_marco" required />
            <label htmlFor="password">Password</label>
            <div className="password-field">
              <input id="password" type={passwordVisible ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" placeholder="Enter your password" required />
              <button className="password-toggle" type="button" aria-label={passwordVisible ? 'Hide password' : 'Show password'} aria-pressed={passwordVisible} onClick={() => setPasswordVisible((visible) => !visible)}>
                <Icon name={passwordVisible ? 'eyeOff' : 'eye'} size={17} />
              </button>
            </div>
            {error && <div className="inline-error" role="alert">{error}</div>}
            <button className="button button-primary login-submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}<Icon name="arrow" size={17} /></button>
          </form>
          <div className="demo-accounts" aria-label="Demo account credentials">
            <div className="demo-accounts-heading">DEMO ACCOUNTS <span>Preview access</span></div>
            <div className="demo-account-row">
              <span className="demo-account-role">Officer</span>
              <code>officer_marco / officer@123</code>
              <button className="demo-fill-button" type="button" onClick={() => { setUsername('officer_marco'); setPassword('officer@123') }} aria-label="Fill Officer demo account">Fill</button>
            </div>
            <div className="demo-account-row">
              <span className="demo-account-role">Cashier</span>
              <code>cashier_elena / cashier@123</code>
              <button className="demo-fill-button" type="button" onClick={() => { setUsername('cashier_elena'); setPassword('cashier@123') }} aria-label="Fill Cashier demo account">Fill</button>
            </div>
          </div>
          <div className="login-foot"><span className="secure-dot" />Secure staff access <span className="login-foot-divider">·</span> Officer &amp; cashier accounts</div>
        </div>
        <div className="login-footer">IMPOUNDTANAW <span>·</span> MUNICIPAL RECORDS SYSTEM</div>
      </section>
    </main>
  )
}

function Modal({ title, eyebrow, onClose, children }) {
  useEffect(() => {
    function onKey(event) { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div className="modal-head"><div><div className="eyebrow">{eyebrow}</div><h2 id="modal-title">{title}</h2></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><Icon name="close" /></button></div>
      {children}
    </section>
  </div>
}

function RecordForm({ kind, vehicles, onSubmit, onClose, busy, error }) {
  const [form, setForm] = useState({
    plate_number: '', vehicle_type: 'motorcycle', date_in: today, daily_rate: '50',
    vehicle_id: '', violation_name: '', fine_amount: '', date_recorded: today,
    payment_status: 'paid', total_paid: '', release_now: true,
  })
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const selectedVehicle = vehicles.find((vehicle) => String(vehicle.id) === form.vehicle_id)
  const due = Number(selectedVehicle?.total_due || 0)
  const amountReceived = form.total_paid !== '' ? form.total_paid : form.payment_status === 'paid' ? String(due) : ''
  const title = kind === 'vehicle' ? 'Add an impounded vehicle' : kind === 'violation' ? 'Record a violation' : 'Record payment'

  function submit(event) {
    event.preventDefault()
    const payload = kind === 'vehicle'
      ? { plate_number: form.plate_number, vehicle_type: form.vehicle_type, date_in: form.date_in, daily_rate: Number(form.daily_rate) }
      : kind === 'violation'
        ? { vehicle_id: Number(form.vehicle_id), violation_name: form.violation_name, fine_amount: Number(form.fine_amount), date_recorded: form.date_recorded }
        : { vehicle_id: Number(form.vehicle_id), payment_status: form.payment_status, total_paid: Number(amountReceived || 0), release_now: form.release_now }
    onSubmit(payload)
  }

  return <Modal eyebrow={kind === 'release' ? 'CASHIER DESK' : 'IMPOUND RECORDS'} title={title} onClose={onClose}>
    <form className="record-form" onSubmit={submit}>
      {kind === 'vehicle' && <>
        <label>Plate number<input value={form.plate_number} onChange={(event) => update('plate_number', event.target.value.toUpperCase())} placeholder="e.g. MC-401-ABC" required maxLength={25} /></label>
        <div className="form-grid">
          <label>Vehicle type<select value={form.vehicle_type} onChange={(event) => update('vehicle_type', event.target.value)}><option value="motorcycle">Motorcycle</option><option value="tricycle">Tricycle</option></select></label>
          <label>Date impounded<input type="date" value={form.date_in} max={today} onChange={(event) => update('date_in', event.target.value)} required /></label>
        </div>
        <label>Daily storage rate <span className="field-suffix">PHP / day</span><input type="number" min="1" step="0.01" value={form.daily_rate} onChange={(event) => update('daily_rate', event.target.value)} required /></label>
      </>}
      {kind === 'violation' && <>
        <label>Vehicle<select value={form.vehicle_id} onChange={(event) => update('vehicle_id', event.target.value)} required><option value="">Choose an impounded vehicle</option>{vehicles.filter((vehicle) => vehicle.status !== 'released').map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.plate_number} · {vehicle.vehicle_type}</option>)}</select></label>
        <label>Violation<input value={form.violation_name} onChange={(event) => update('violation_name', event.target.value)} placeholder="e.g. Disregarding traffic sign" required maxLength={150} /></label>
        <div className="form-grid"><label>Fine amount (PHP)<input type="number" min="0" step="0.01" value={form.fine_amount} onChange={(event) => update('fine_amount', event.target.value)} required /></label><label>Date recorded<input type="date" max={today} value={form.date_recorded} onChange={(event) => update('date_recorded', event.target.value)} required /></label></div>
      </>}
      {kind === 'release' && <>
        <label>Vehicle<select value={form.vehicle_id} onChange={(event) => { update('vehicle_id', event.target.value); update('total_paid', '') }} required><option value="">Choose a vehicle</option>{vehicles.filter((vehicle) => vehicle.status !== 'released').map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.plate_number} · {vehicle.status === 'paid' ? 'Payment recorded' : 'Payment due'}</option>)}</select></label>
        {selectedVehicle && <div className="due-summary"><div><span>Storage · {selectedVehicle.days_held} days</span><strong>{money.format(Number(selectedVehicle.storage_fee))}</strong></div><div><span>Violation fines</span><strong>{money.format(Number(selectedVehicle.fines_total))}</strong></div><div className="due-total"><span>Total due</span><strong>{money.format(due)}</strong></div></div>}
        <div className="form-grid"><label>Payment status<select value={form.payment_status} onChange={(event) => { update('payment_status', event.target.value); if (event.target.value === 'unpaid') update('release_now', false) }}><option value="paid">Paid in full</option><option value="unpaid">Unpaid</option></select></label><label>Amount received (PHP)<input type="number" min="0" step="0.01" value={amountReceived} onChange={(event) => update('total_paid', event.target.value)} required /></label></div>
        <label className={`release-check ${form.payment_status !== 'paid' ? 'is-disabled' : ''}`}><input type="checkbox" checked={form.release_now} disabled={form.payment_status !== 'paid'} onChange={(event) => update('release_now', event.target.checked)} /><span><strong>Release vehicle after payment</strong><small>Only available when the full balance is paid.</small></span></label>
      </>}
      {error && <div className="inline-error" role="alert">{error}</div>}
      <div className="modal-actions"><button type="button" className="button button-quiet" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : kind === 'release' ? 'Save payment' : 'Save record'}<Icon name="arrow" size={16} /></button></div>
    </form>
  </Modal>
}

function VehicleTable({ vehicles, onAction, role }) {
  return <div className="table-scroll"><table><thead><tr><th>VEHICLE</th><th>DATE IN</th><th>DAYS HELD</th><th>AMOUNT DUE</th><th>STATUS</th><th /></tr></thead><tbody>
    {vehicles.map((vehicle) => <tr key={vehicle.id}>
      <td><div className="vehicle-cell"><span className={`vehicle-avatar ${vehicle.vehicle_type}`}><Icon name="vehicles" size={18} /></span><span><strong>{vehicle.plate_number}</strong><small>{vehicle.vehicle_type}</small></span></div></td>
      <td>{dateLabel(vehicle.date_in)}</td><td><span className="days-cell">{vehicle.days_held}<small>days</small></span></td><td className="amount-cell">{money.format(Number(vehicle.total_due || 0))}</td><td><Status value={vehicle.status} /></td>
      <td>{role === 'cashier' && vehicle.status !== 'released' ? <button className="row-action" onClick={() => onAction(vehicle)}>{vehicle.status === 'paid' ? 'Release' : 'Collect'}<Icon name="chevron" size={15} /></button> : <span className="row-id">#{String(vehicle.id).padStart(3, '0')}</span>}</td>
    </tr>)}
  </tbody></table>
    {vehicles.length === 0 && <div className="empty-state"><span className="empty-icon"><Icon name="search" size={22} /></span><strong>No vehicles found</strong><span>Try changing your search or filters.</span></div>}
  </div>
}

export default function App() {
  const [user, setUser] = useState(null)
  const [authReady, setAuthReady] = useState(false)
  const [loginBusy, setLoginBusy] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [page, setPage] = useState('overview')
  const [vehicles, setVehicles] = useState([])
  const [violations, setViolations] = useState([])
  const [releases, setReleases] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [vehiclePage, setVehiclePage] = useState(1)
  const [modal, setModal] = useState('')
  const [modalError, setModalError] = useState('')
  const [saving, setSaving] = useState(false)

  const loadData = useCallback(async ({ background = false } = {}) => {
    if (!background) {
      setLoading(true)
      setError('')
    }
    try {
      const [vehicleResponse, violationResponse, releaseResponse] = await Promise.all([
        api.get('vehicles.php?per_page=100'),
        api.get('violations.php'),
        api.get('releases.php'),
      ])
      const additionalPages = await Promise.all(
        Array.from({ length: Math.max(0, Number(vehicleResponse.pagination?.total_pages || 1) - 1) }, (_, index) =>
          api.get(`vehicles.php?per_page=100&page=${index + 2}`)),
      )
      setVehicles([...(vehicleResponse.data || []), ...additionalPages.flatMap((response) => response.data || [])])
      setViolations(violationResponse.data || [])
      setReleases(releaseResponse.data || [])
      setError('')
    } catch (requestError) {
      setError(requestError.message)
      if (requestError.message.toLowerCase().includes('authentication required')) setUser(null)
    } finally {
      if (!background) setLoading(false)
    }
  }, [])

  useEffect(() => {
    api.get('auth.php').then((response) => setUser(response.authenticated ? response.user : null))
      .catch((requestError) => setLoginError(requestError.message))
      .finally(() => setAuthReady(true))
  }, [])
  useEffect(() => { if (user) loadData() }, [user, loadData])
  useEffect(() => {
    if (!user) return undefined

    let active = true
    let refreshing = false
    let timeoutId

    async function pollData() {
      if (!active || refreshing) return
      if (document.visibilityState !== 'visible') {
        timeoutId = window.setTimeout(pollData, 15_000)
        return
      }

      refreshing = true
      try {
        await loadData({ background: true })
      } finally {
        refreshing = false
        if (active) timeoutId = window.setTimeout(pollData, 15_000)
      }
    }

    function handleVisibilityChange() {
      if (document.visibilityState !== 'visible') return
      window.clearTimeout(timeoutId)
      void pollData()
    }

    timeoutId = window.setTimeout(pollData, 15_000)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      active = false
      window.clearTimeout(timeoutId)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [user, loadData])

  async function signIn(credentials) {
    setLoginBusy(true)
    setLoginError('')
    try {
      const response = await api.post('auth.php', credentials)
      setUser(response.user)
    } catch (requestError) {
      setLoginError(requestError.message)
    } finally {
      setLoginBusy(false)
    }
  }

  async function signOut() {
    try {
      await api.del('auth.php')
      setUser(null)
      setVehicles([])
      setViolations([])
      setReleases([])
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function saveRecord(payload) {
    setSaving(true)
    setModalError('')
    try {
      if (modal === 'vehicle') await api.post('vehicles.php', payload)
      else if (modal === 'violation') await api.post('violations.php', payload)
      else await api.post('releases.php', payload)
      setModal('')
      await loadData()
    } catch (requestError) {
      setModalError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  const activeVehicles = vehicles.filter((vehicle) => vehicle.status !== 'released')
  const filteredVehicles = useMemo(() => vehicles.filter((vehicle) => {
    const query = search.trim().toLowerCase()
    const matchesSearch = !query || [vehicle.plate_number, vehicle.vehicle_type].some((value) => String(value).toLowerCase().includes(query))
    return matchesSearch && (statusFilter === 'all' || vehicle.status === statusFilter)
  }), [vehicles, search, statusFilter])
  const vehiclePageSize = 20
  const vehiclePageCount = Math.max(1, Math.ceil(filteredVehicles.length / vehiclePageSize))
  const visibleVehicles = filteredVehicles.slice((vehiclePage - 1) * vehiclePageSize, vehiclePage * vehiclePageSize)
  useEffect(() => { setVehiclePage(1) }, [search, statusFilter])

  if (!authReady) return <div className="app-loading"><span className="loading-mark"><Icon name="vehicles" size={24} /></span><span>Preparing your workspace…</span></div>
  if (!user) return <Login onLogin={signIn} error={loginError} busy={loginBusy} />

  const isOfficer = user.role === 'impound_officer'
  const navItems = [
    { id: 'overview', label: 'Overview', group: 'WORKSPACE' },
    { id: 'vehicles', label: 'Vehicles', group: 'RECORDS', count: activeVehicles.length },
    { id: 'violations', label: 'Violations', group: 'RECORDS' },
    { id: 'releases', label: 'Releases', group: 'RECORDS' },
  ]
  const heading = { overview: 'Good day', vehicles: 'Vehicle records', violations: 'Violation log', releases: 'Release desk' }
  const subheading = {
    overview: 'Here’s what’s happening at the impound lot.',
    vehicles: 'Every vehicle, accounted for from arrival to release.',
    violations: 'A clear record of every citation and fine.',
    releases: 'Payments, balances, and cleared vehicles.',
  }
  const firstName = user.full_name?.split(' ')[0] || 'there'
  const dateText = new Date().toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand brand-sidebar"><span className="brand-mark"><Icon name="vehicles" size={21} /></span><span>Impound<span className="brand-accent">Tanaw</span></span></div>
      <div className="side-location"><span className="location-dot" /><span><strong>City impound lot</strong><small>Operations portal</small></span><Icon name="chevron" size={14} /></div>
      <nav className="side-nav" aria-label="Main navigation">
        {['WORKSPACE', 'RECORDS'].map((group) => <div key={group} className="nav-group"><span className="nav-label">{group}</span>
          {navItems.filter((item) => item.group === group).map((item) => <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => setPage(item.id)}><Icon name={item.id} /><span>{item.label}</span>{item.count > 0 && <span className="nav-count">{item.count}</span>}</button>)}
        </div>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="sidebar-help"><span className="help-spark">✳</span><strong>Everything in its place.</strong><p>Transparent records make for smoother days at the lot.</p></div>
        <div className="profile-row"><span className="profile-avatar">{initials(user.full_name)}</span><span className="profile-info"><strong>{user.full_name}</strong><small>{isOfficer ? 'Impound officer' : 'Cashier'}</small></span><button className="logout-button" onClick={signOut} aria-label="Sign out"><Icon name="logout" size={18} /></button></div>
      </div>
    </aside>
    <main className="main-content">
      <header className="topbar"><div className="breadcrumb"><span>ImpoundTanaw</span><Icon name="chevron" size={14} /><strong>{navItems.find((item) => item.id === page)?.label}</strong></div><div className="topbar-right"><span className="today-date"><Icon name="calendar" size={16} />{dateText}</span><span className="topbar-avatar">{initials(user.full_name)}</span></div></header>
      <div className="page-content">
        <div className="page-heading"><div><div className="eyebrow">{page === 'overview' ? `${new Date().toLocaleDateString('en-PH', { weekday: 'long' }).toUpperCase()} · CITY IMPOUND LOT` : 'IMPOUND RECORDS · ' + (isOfficer ? 'OFFICER VIEW' : 'CASHIER VIEW')}</div><h1>{page === 'overview' ? <>{heading[page]}, {firstName}<span className="heading-period">.</span></> : heading[page]}</h1><p>{subheading[page]}</p></div>
          {(page === 'overview' || page === 'vehicles') && isOfficer && <button className="button button-primary heading-action" onClick={() => { setModal('vehicle'); setModalError('') }}><Icon name="plus" size={17} />Add vehicle</button>}
          {page === 'violations' && isOfficer && <button className="button button-primary heading-action" onClick={() => { setModal('violation'); setModalError('') }}><Icon name="plus" size={17} />Add violation</button>}
          {page === 'releases' && !isOfficer && <button className="button button-primary heading-action" onClick={() => { setModal('release'); setModalError('') }}><Icon name="plus" size={17} />Record payment</button>}
        </div>
        {error && <div className="notice-error" role="alert"><span>{error}</span><button onClick={loadData}>Try again</button></div>}
        {page === 'overview' && <>
          <section className="stats-grid" aria-label="Impound lot summary">
            <article className="stat-card stat-card-primary"><div className="stat-top"><span>Currently in lot</span><span className="stat-icon"><Icon name="vehicles" /></span></div><strong className="stat-number">{loading ? '—' : activeVehicles.length.toString().padStart(2, '0')}</strong><div className="stat-foot"><span className="stat-dot" />Vehicles awaiting clearance</div><div className="stat-watermark"><Icon name="vehicles" size={84} /></div></article>
            <article className="stat-card"><div className="stat-top"><span>Ready for release</span><span className="stat-icon icon-mint"><Icon name="check" /></span></div><strong className="stat-number">{loading ? '—' : vehicles.filter((vehicle) => vehicle.status === 'paid').length.toString().padStart(2, '0')}</strong><div className="stat-foot"><span className="mini-status mini-paid" />Paid and cleared to go</div></article>
            <article className="stat-card"><div className="stat-top"><span>Payments recorded</span><span className="stat-icon icon-lilac"><Icon name="releases" /></span></div><strong className="stat-number">{loading ? '—' : releases.filter((release) => release.payment_status === 'paid').length.toString().padStart(2, '0')}</strong><div className="stat-foot">Across all release records</div></article>
            <article className="stat-card"><div className="stat-top"><span>Open violation fines</span><span className="stat-icon icon-peach"><Icon name="violations" /></span></div><strong className="stat-number stat-money">{money.format(vehicles.filter((vehicle) => vehicle.status !== 'released').reduce((total, vehicle) => total + Number(vehicle.fines_total || 0), 0))}</strong><div className="stat-foot">For vehicles still in the lot</div></article>
          </section>
          <section className="dashboard-grid">
            <article className="panel recent-panel"><div className="panel-heading"><div><div className="eyebrow">THE LOT, AT A GLANCE</div><h2>Recently impounded</h2></div><button className="text-link" onClick={() => setPage('vehicles')}>All vehicles<Icon name="arrow" size={16} /></button></div>
              {loading ? <div className="table-skeleton"><span /><span /><span /></div> : <VehicleTable vehicles={vehicles.slice(0, 5)} role={user.role} onAction={() => { setModal('release'); setModalError('') }} />}
            </article>
            <aside className="panel lot-panel"><div className="panel-heading"><div><div className="eyebrow">TODAY’S SNAPSHOT</div><h2>Lot status</h2></div><span className="live-tag"><span />LIVE</span></div>
              <div className="lot-visual"><div className="lot-ring"><div><strong>{loading ? '—' : activeVehicles.length}</strong><span>vehicles</span></div></div><div className="lot-legend"><div><span className="legend-dot dot-impounded" /><span>Awaiting payment</span><strong>{vehicles.filter((vehicle) => vehicle.status === 'impounded').length}</strong></div><div><span className="legend-dot dot-paid" /><span>Ready to release</span><strong>{vehicles.filter((vehicle) => vehicle.status === 'paid').length}</strong></div></div></div>
              <div className="lot-foot"><Icon name="clock" size={16} /><span>Storage is calculated daily at each vehicle’s rate.</span></div>
            </aside>
          </section>
          <section className="bottom-note"><span className="note-icon">✳</span><div><strong>A fair release starts with a clear record.</strong><p>Storage fees are calculated from the impound date and verified by the system before a vehicle can be released.</p></div><span className="note-scribble">made for the city <span>↗</span></span></section>
        </>}
        {page === 'vehicles' && <section className="panel records-panel"><div className="records-toolbar"><div><div className="eyebrow">ALL VEHICLES</div><h2>Impound register <span className="record-count">{filteredVehicles.length}</span></h2></div><div className="toolbar-controls"><label className="search-box"><Icon name="search" size={18} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search plate or type" aria-label="Search vehicles" />{search && <button aria-label="Clear search" onClick={() => setSearch('')}><Icon name="close" size={15} /></button>}</label><select className="filter-select" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter by status"><option value="all">All statuses</option><option value="impounded">In impound</option><option value="paid">Ready for release</option><option value="released">Released</option></select></div></div>{loading ? <div className="table-skeleton"><span /><span /><span /></div> : <><VehicleTable vehicles={visibleVehicles} role={user.role} onAction={() => { setModal('release'); setModalError('') }} />{vehiclePageCount > 1 && <div className="pagination"><span>Showing {((vehiclePage - 1) * vehiclePageSize) + 1}–{Math.min(vehiclePage * vehiclePageSize, filteredVehicles.length)} of {filteredVehicles.length} vehicles</span><div><button className="page-button" disabled={vehiclePage === 1} onClick={() => setVehiclePage((current) => current - 1)}>Previous</button><span className="page-number">{vehiclePage} <span>of</span> {vehiclePageCount}</span><button className="page-button" disabled={vehiclePage === vehiclePageCount} onClick={() => setVehiclePage((current) => current + 1)}>Next</button></div></div>}</>}</section>}
        {page === 'violations' && <section className="panel records-panel"><div className="records-toolbar"><div><div className="eyebrow">CITATIONS &amp; FINES</div><h2>Violation log <span className="record-count">{violations.length}</span></h2></div></div>
          <div className="table-scroll"><table><thead><tr><th>VEHICLE</th><th>VIOLATION</th><th>DATE RECORDED</th><th>FINE AMOUNT</th><th /></tr></thead><tbody>{violations.map((violation) => <tr key={violation.id}><td><div className="vehicle-cell"><span className="vehicle-avatar"><Icon name="vehicles" size={17} /></span><strong>{violation.plate_number}</strong></div></td><td className="violation-name">{violation.violation_name}</td><td>{dateLabel(violation.date_recorded)}</td><td className="amount-cell">{money.format(Number(violation.fine_amount))}</td><td><span className="row-id">#{String(violation.id).padStart(3, '0')}</span></td></tr>)}</tbody></table>{!violations.length && !loading && <div className="empty-state"><span className="empty-icon"><Icon name="violations" size={22} /></span><strong>No violations recorded</strong><span>New citations will show up here.</span></div>}</div>
        </section>}
        {page === 'releases' && <section className="panel records-panel"><div className="records-toolbar"><div><div className="eyebrow">CASHIER TRANSACTIONS</div><h2>Release records <span className="record-count">{releases.length}</span></h2></div></div>
          <div className="table-scroll"><table><thead><tr><th>VEHICLE</th><th>PAYMENT</th><th>STORAGE</th><th>FINES</th><th>RELEASE DATE</th><th>STATUS</th></tr></thead><tbody>{releases.map((release) => <tr key={release.id}><td><div className="vehicle-cell"><span className="vehicle-avatar"><Icon name="vehicles" size={17} /></span><span><strong>{release.plate_number}</strong><small>{release.vehicle_type}</small></span></div></td><td className="amount-cell">{money.format(Number(release.total_paid))}</td><td>{money.format(Number(release.storage_fee))}</td><td>{money.format(Number(release.fines_total))}</td><td>{dateLabel(release.release_date)}</td><td><Status value={release.payment_status === 'paid' ? release.release_date ? 'released' : 'paid' : 'impounded'} /></td></tr>)}</tbody></table>{!releases.length && !loading && <div className="empty-state"><span className="empty-icon"><Icon name="releases" size={22} /></span><strong>No release records yet</strong><span>Payments and clearances will appear here.</span></div>}</div>
        </section>}
        <footer className="page-footer"><span>IMPOUNDTANAW <i>✳</i> MUNICIPAL RECORDS SYSTEM</span><span>Clear records, fair releases.</span></footer>
      </div>
    </main>
    {modal && <RecordForm kind={modal} vehicles={activeVehicles} onSubmit={saveRecord} onClose={() => setModal('')} busy={saving} error={modalError} />}
  </div>
}
