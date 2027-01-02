import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from './lib/supabase'

const money = (cents = 0) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents / 100)
const icons = ['👒', '🕶️', '🍉', '🌴', '🐚', '🍍', '🦩', '🌺']
const colors = ['mint', 'blue', 'pink', 'yellow']
const getError = (error) => error?.message || 'No pudimos completar la operación. Intentá nuevamente.'
const activeTripKey = 'chocolate-brasil-active-trip'
const avatarPositions = { cristian: '0% 0%', chiara: '33.333% 0%', bety: '66.667% 0%', rodri: '100% 0%', rodrigo: '100% 0%', jor: '0% 100%', guillermo: '33.333% 100%', angel: '66.667% 100%', maca: '100% 100%' }
const normalizeName = (name = '') => name.trim().toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '')
const getAvatarPosition = (name = '') => avatarPositions[normalizeName(name)] || null
const avatarStyle = (name) => { const position = getAvatarPosition(name); return position ? { '--avatar-position': position } : undefined }

export default function App() {
  const urlParams = new URLSearchParams(window.location.search)
  const inviteFromUrl = urlParams.get('join') || ''
  const recoveryFromUrl = urlParams.get('recover') || ''
  const autoRecoveryPromise = useRef(null)
  const [session, setSession] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [tripId, setTripId] = useState(recoveryFromUrl ? '' : (localStorage.getItem(activeTripKey) || ''))
  const [trip, setTrip] = useState(null)
  const [memberId, setMemberId] = useState('')
  const [people, setPeople] = useState([])
  const [expenses, setExpenses] = useState([])
  const [settlementPayments, setSettlementPayments] = useState([])
  const [inviteLink, setInviteLink] = useState(localStorage.getItem('chocolate-brasil-invite-link') || '')
  const [tripName, setTripName] = useState('Florianópolis · Brasil')
  const [displayName, setDisplayName] = useState('')
  const [inviteCode, setInviteCode] = useState(inviteFromUrl)
  const [recoveryCode, setRecoveryCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [showGuestForm, setShowGuestForm] = useState(false)
  const [guestName, setGuestName] = useState('')
  const [selectedAvatar, setSelectedAvatar] = useState(null)
  const [editingExpense, setEditingExpense] = useState(null)
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [payer, setPayer] = useState('')
  const [selected, setSelected] = useState([])
  const [category, setCategory] = useState('Comida')
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10))

  useEffect(() => {
    let mounted = true
    supabase?.auth.getSession().then(({ data }) => {
      if (mounted) { setSession(data.session); setAuthLoading(false) }
    }).catch(() => { if (mounted) setAuthLoading(false) })
    const { data: listener } = supabase?.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setAuthLoading(false)
    }) || { data: { subscription: null } }
    return () => { mounted = false; listener?.subscription?.unsubscribe() }
  }, [])

  async function ensureSession() {
    if (!supabase) throw new Error('Falta configurar la conexión con la base de datos.')
    const { data: current } = await supabase.auth.getSession()
    if (current.session) { setSession(current.session); return current.session }
    const { data, error: authError } = await supabase.auth.signInAnonymously()
    if (authError) throw new Error(authError.message.includes('Anonymous') ? 'Hay que habilitar el acceso anónimo en Supabase para que puedas entrar sin correo ni contraseña.' : getError(authError))
    setSession(data.session)
    return data.session
  }

  async function loadTrip(id, currentMemberId = '') {
    const [tripResult, peopleResult, expenseResult, settlementResult] = await Promise.all([
      supabase.from('trips').select('id,name').eq('id', id).single(),
      supabase.from('trip_members').select('id,display_name,is_owner,user_id').eq('trip_id', id).order('created_at'),
      supabase.from('expenses').select('id,title,category,amount_cents,paid_by,created_by,expense_date,created_at,expense_shares(member_id,share_cents)').eq('trip_id', id).order('created_at', { ascending: false }),
      supabase.from('settlement_payments').select('id,from_member_id,to_member_id,amount_cents,created_at').eq('trip_id', id).order('created_at', { ascending: false }),
    ])
    if (tripResult.error) throw tripResult.error
    if (peopleResult.error) throw peopleResult.error
    if (expenseResult.error) throw expenseResult.error
    if (settlementResult.error) throw settlementResult.error
    setTrip(tripResult.data)
    setPeople(peopleResult.data)
    setExpenses(expenseResult.data)
    setSettlementPayments(settlementResult.data || [])
    const mine = peopleResult.data.find((p) => p.user_id === session?.user?.id)
    setMemberId(currentMemberId || mine?.id || '')
    if (peopleResult.data.length) {
      setPayer((current) => current || mine?.id || peopleResult.data[0].id)
      setSelected((current) => current.length ? current : peopleResult.data.map((p) => p.id))
    }
    setTripId(id)
    localStorage.setItem(activeTripKey, id)
    window.history.replaceState({}, '', window.location.pathname)
  }

  useEffect(() => {
    if (!session || tripId || !supabase) return
    let cancelled = false
    supabase.from('trip_members').select('trip_id,id').eq('user_id', session.user.id).limit(1).maybeSingle()
      .then(({ data, error: lookupError }) => {
        if (cancelled || lookupError || !data?.trip_id) return
        loadTrip(data.trip_id, data.id).catch((e) => {
          if (!cancelled) setError(getError(e))
        })
      })
    return () => { cancelled = true }
    // Recover the existing trip for a returning participant when local storage was cleared.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.id, tripId])

  useEffect(() => {
    if (!session || !tripId || !supabase) return
    loadTrip(tripId).catch((e) => { setError(getError(e)); setTrip(null); setTripId(''); localStorage.removeItem(activeTripKey) })
    // The active trip is loaded once per selected trip/session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.id, tripId])

  async function recoverTrip(event) {
    event.preventDefault()
    const token = recoveryCode.trim().toLowerCase()
    if (!/^[a-f0-9]{64}$/.test(token)) {
      setError('Pegá el código completo de recuperación.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await ensureSession()
      const { data, error: recoveryError } = await supabase.rpc('claim_trip_recovery', { p_token: token })
      if (recoveryError) throw recoveryError
      const recovered = Array.isArray(data) ? data[0] : data
      if (!recovered?.trip_id || !recovered?.member_id) throw new Error('La recuperación no devolvió el viaje original.')
      await loadTrip(recovered.trip_id, recovered.member_id)
      setRecoveryCode('')
      setNotice('¡Acceso recuperado! Volviste al viaje original con sus participantes y gastos.')
    } catch (e) {
      setError(getError(e))
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (authLoading || !recoveryFromUrl || !supabase) return
    let cancelled = false
    setBusy(true)
    setError('')
    // React StrictMode monta, limpia y vuelve a montar los efectos en desarrollo.
    // Compartimos una única promesa para que la limpieza del primer montaje no
    // descarte la recuperación ni deje bloqueado el segundo intento.
    if (!autoRecoveryPromise.current) {
      autoRecoveryPromise.current = (async () => {
        await ensureSession()
        const { data, error: recoveryError } = await supabase.rpc('claim_trip_recovery', { p_token: recoveryFromUrl })
        if (recoveryError) throw recoveryError
        const recovered = Array.isArray(data) ? data[0] : data
        if (!recovered?.trip_id || !recovered?.member_id) throw new Error('No se pudo abrir el viaje original.')
        return recovered
      })()
    }
    autoRecoveryPromise.current
      .then(async (recovered) => {
        if (cancelled) return
        await loadTrip(recovered.trip_id, recovered.member_id)
        setNotice('¡Bienvenido de nuevo! Tu viaje original está listo.')
      })
      .catch((e) => {
        if (!cancelled) setError(getError(e))
      })
      .finally(() => {
        if (!cancelled) setBusy(false)
      })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, tripId, recoveryFromUrl])

  async function createTrip(event) {
    event.preventDefault(); setBusy(true); setError('')
    try {
      await ensureSession()
      const { data, error: rpcError } = await supabase.rpc('create_trip', { p_name: tripName.trim(), p_display_name: displayName.trim() })
      if (rpcError) throw rpcError
      const created = Array.isArray(data) ? data[0] : data
      await loadTrip(created.trip_id, created.member_id)
      const link = new URL(window.location.href)
      link.search = '?join=' + encodeURIComponent(created.invite_code)
      setInviteLink(link.toString())
      localStorage.setItem('chocolate-brasil-invite-link', link.toString())
      setNotice('¡Viaje creado! Compartí el enlace para invitar al grupo.')
    } catch (e) { setError(getError(e)) } finally { setBusy(false) }
  }

  async function joinTrip(event) {
    event.preventDefault(); setBusy(true); setError('')
    try {
      await ensureSession()
      const { data, error: rpcError } = await supabase.rpc('join_trip', { p_invite_code: inviteCode.trim(), p_display_name: displayName.trim() })
      if (rpcError) throw rpcError
      const joined = Array.isArray(data) ? data[0] : data
      await loadTrip(joined.trip_id, joined.member_id)
      setNotice('¡Ya estás dentro del viaje!')
    } catch (e) { setError(getError(e)) } finally { setBusy(false) }
  }

  async function addExpense(event) {
    event.preventDefault(); setBusy(true); setError('')
    const cents = Math.round(Number(amount) * 100)
    if (!title.trim() || !Number.isSafeInteger(cents) || cents <= 0 || !payer || selected.length === 0) {
      setError('Completá el concepto, un importe válido, quién pagó y al menos una persona que comparta.')
      setBusy(false); return
    }
    try {
      const { data: inserted, error: insertError } = await supabase.from('expenses').insert({
        trip_id: tripId, title: title.trim(), category, amount_cents: cents,
        paid_by: payer, created_by: session.user.id, expense_date: expenseDate,
      }).select('id').single()
      if (insertError) throw insertError
      const base = Math.floor(cents / selected.length)
      const remainder = cents % selected.length
      const shares = selected.map((id, index) => ({ expense_id: inserted.id, trip_id: tripId, member_id: id, share_cents: base + (index < remainder ? 1 : 0) }))
      const { error: shareError } = await supabase.from('expense_shares').insert(shares)
      if (shareError) {
        await supabase.from('expenses').delete().eq('id', inserted.id)
        throw shareError
      }
      await loadTrip(tripId, memberId)
      setTitle(''); setAmount(''); setCategory('Comida'); setShowForm(false)
      setNotice('¡Gasto guardado! Todos los integrantes ya pueden verlo.')
    } catch (e) { setError(getError(e)) } finally { setBusy(false) }
  }

  function startEdit(expense) {
    setEditingExpense(expense.id)
    setTitle(expense.title)
    setAmount((Number(expense.amount_cents) / 100).toFixed(2))
    setCategory(expense.category || 'Otros')
    setPayer(expense.paid_by)
    setExpenseDate(expense.expense_date)
    setSelected((expense.expense_shares || []).map((share) => share.member_id))
    setShowForm(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function saveExpenseEdit(event) {
    event.preventDefault()
    setBusy(true); setError('')
    const cents = Math.round(Number(amount) * 100)
    if (!title.trim() || !Number.isSafeInteger(cents) || cents <= 0 || !payer || selected.length === 0) {
      setError('Completá el concepto, un importe válido, quién pagó y al menos una persona que comparta.')
      setBusy(false); return
    }
    try {
      const { error: updateError } = await supabase.from('expenses').update({
        title: title.trim(), category, amount_cents: cents, paid_by: payer, expense_date: expenseDate,
      }).eq('id', editingExpense)
      if (updateError) throw updateError
      const { error: deleteSharesError } = await supabase.from('expense_shares').delete().eq('expense_id', editingExpense)
      if (deleteSharesError) throw deleteSharesError
      const base = Math.floor(cents / selected.length)
      const remainder = cents % selected.length
      const shares = selected.map((id, index) => ({ expense_id: editingExpense, trip_id: tripId, member_id: id, share_cents: base + (index < remainder ? 1 : 0) }))
      const { error: shareError } = await supabase.from('expense_shares').insert(shares)
      if (shareError) throw shareError
      await loadTrip(tripId, memberId)
      setEditingExpense(null); setTitle(''); setAmount(''); setShowForm(false)
      setNotice('Gasto actualizado. Los saldos se recalcularon.')
    } catch (e) { setError(getError(e)) } finally { setBusy(false) }
  }

  async function deleteExpense(expense) {
    if (!window.confirm('¿Eliminar el gasto "' + expense.title + '"? Esta acción no se puede deshacer.')) return
    setBusy(true); setError('')
    try {
      const { error: deleteError } = await supabase.from('expenses').delete().eq('id', expense.id)
      if (deleteError) throw deleteError
      await loadTrip(tripId, memberId)
      setNotice('Gasto eliminado y saldos recalculados.')
    } catch (e) { setError(getError(e)) } finally { setBusy(false) }
  }

  function togglePerson(id) {
    setSelected((current) => current.includes(id) ? current.filter((x) => x !== id) : [...current, id])
  }

  useEffect(() => {
    if (!session || !tripId || !supabase) return
    const refresh = () => loadTrip(tripId, memberId).catch((e) => setError(getError(e)))
    const channel = supabase.channel('trip-' + tripId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses', filter: 'trip_id=eq.' + tripId }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'expense_shares', filter: 'trip_id=eq.' + tripId }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'settlement_payments', filter: 'trip_id=eq.' + tripId }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'trip_members', filter: 'trip_id=eq.' + tripId }, refresh)
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [session?.user?.id, tripId, memberId])

  const totals = useMemo(() => {
    const result = Object.fromEntries(people.map((p) => [p.id, { paid: 0, share: 0 }]))
    expenses.forEach((expense) => {
      if (result[expense.paid_by]) result[expense.paid_by].paid += Number(expense.amount_cents)
      ;(expense.expense_shares || []).forEach((share) => { if (result[share.member_id]) result[share.member_id].share += Number(share.share_cents) })
    })
    return result
  }, [people, expenses])
  const totalSpent = expenses.reduce((sum, e) => sum + Number(e.amount_cents), 0)
  const balances = people.map((p) => {
    const sent = settlementPayments.filter((payment) => payment.from_member_id === p.id).reduce((sum, payment) => sum + Number(payment.amount_cents), 0)
    const received = settlementPayments.filter((payment) => payment.to_member_id === p.id).reduce((sum, payment) => sum + Number(payment.amount_cents), 0)
    return { ...p, paid: totals[p.id]?.paid || 0, balance: (totals[p.id]?.paid || 0) - (totals[p.id]?.share || 0) + sent - received }
  })
  const settlements = (() => {
    const creditors = balances.filter((p) => p.balance > 0).map((p) => ({ id: p.id, amount: p.balance }))
    const debtors = balances.filter((p) => p.balance < 0).map((p) => ({ id: p.id, amount: -p.balance }))
    const transfers = []; let i = 0; let j = 0
    while (i < creditors.length && j < debtors.length) {
      const cents = Math.min(creditors[i].amount, debtors[j].amount)
      if (cents) transfers.push({ from: debtors[j].id, to: creditors[i].id, amount: cents })
      creditors[i].amount -= cents; debtors[j].amount -= cents
      if (!creditors[i].amount) i++
      if (!debtors[j].amount) j++
    }
    return transfers
  })()

  async function markSettled(transfer) {
    if (busy) return
    setBusy(true); setError('')
    try {
      const { error: paymentError } = await supabase.rpc('mark_settlement_paid', {
        p_trip_id: tripId,
        p_from_member_id: transfer.from,
        p_to_member_id: transfer.to,
        p_amount_cents: transfer.amount,
      })
      if (paymentError) throw paymentError
      await loadTrip(tripId, memberId)
      setNotice('¡Pago saldado! Los saldos de todo el grupo se actualizaron.')
    } catch (e) { setError(getError(e)); await loadTrip(tripId, memberId).catch(() => {}) }
    finally { setBusy(false) }
  }

  async function addGuest(event) {
    event.preventDefault()
    const name = guestName.trim()
    if (!name || name.length > 40) {
      setError('Ingresá un nombre de hasta 40 caracteres.')
      return
    }
    setBusy(true); setError('')
    try {
      const { error: guestError } = await supabase.rpc('add_trip_guest', {
        p_trip_id: tripId,
        p_display_name: name,
      })
      if (guestError) throw guestError
      await loadTrip(tripId, memberId)
      setGuestName('')
      setShowGuestForm(false)
      setNotice(name + ' se sumó al grupo. Ya podés incluirlo en los gastos.')
    } catch (e) { setError(getError(e)) } finally { setBusy(false) }
  }

  async function copyInvite() {
    try { await navigator.clipboard.writeText(inviteLink); setNotice('Enlace copiado. ¡Mandalo al grupo!') }
    catch { setNotice('Copiá el enlace que aparece debajo del botón.') }
  }

  if (!supabase) return <main className="app-shell"><header className="topbar"><a className="brand" href="#"><span className="brand-mark">c<span>·</span>b</span><span>chocolate <b>brasil</b></span></a></header><section className="panel"><h2>Falta conectar la base de datos</h2><p>La aplicación todavía no tiene configuradas las variables de conexión con Supabase en Vercel.</p></section></main>

  if (authLoading) return <main className="app-shell"><div className="panel"><h2>Preparando tu viaje…</h2></div></main>

  if (!trip) return (
    <main className="app-shell access-shell">
      <header className="topbar"><a className="brand" href="#"><span className="brand-mark">c<span>·</span>b</span><span>chocolate <b>brasil</b></span></a><div className="trip-pill">☀ VIAJE COMPARTIDO</div></header>
      <section className="hero"><div className="hero-copy"><div className="eyebrow">☀ FLORIANÓPOLIS · BRASIL</div><h1>Florianópolis 2027<br/><em>¡Hora de disfrutar!</em></h1><p>Todos los gastos del viaje, en un solo lugar. Cada viajero desde su propio celular.</p></div><div className="hero-art"><div className="art-sun"/><div className="art-palm palm-left"><i/><b/><b/><b/></div><div className="art-palm palm-right"><i/><b/><b/><b/></div><div className="art-sea"/><div className="art-sand"/><div className="art-umbrella"><i/><b/></div><div className="art-coconut">🥥</div></div></section>
      <section className="panel access-panel">
        {inviteCode ? <><span className="section-kicker">TE INVITARON A COMPARTIR</span><h2>Sumate al viaje 🌴</h2><p className="panel-intro">Ingresá tu nombre para entrar al grupo y ver los gastos compartidos.</p><form className="expense-form" onSubmit={joinTrip}><label>Tu nombre<input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Ej. Ana" maxLength="40" required/></label><button className="primary-button" disabled={busy}>{busy ? 'Ingresando…' : 'Entrar al viaje →'}</button></form></> :
        <><span className="section-kicker">UN VIAJE, UN EQUIPO</span><h2>Empecemos a compartir ☀️</h2><p className="panel-intro">Creá el viaje y después compartí el enlace con los demás viajeros.</p><form className="expense-form" onSubmit={createTrip}><label>Nombre del viaje<input value={tripName} onChange={(e) => setTripName(e.target.value)} maxLength="80" required/></label><label>Tu nombre<input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Ej. Ana" maxLength="40" required/></label><button className="primary-button" disabled={busy}>{busy ? 'Creando…' : 'Crear viaje y obtener invitación →'}</button></form><div className="access-divider">¿Ya te pasaron un enlace?</div><form className="expense-form" onSubmit={joinTrip}><label>Código de invitación<input value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} placeholder="Pegá el código del enlace"/></label><button className="secondary-button" disabled={busy || !inviteCode.trim()}>Sumarme a un viaje</button></form></>}
        {error && <div className="notice error-notice" role="alert">{error}</div>}
        {inviteLink && <div className="invite-created"><strong>¡Tu viaje ya está creado!</strong><p>Compartí este enlace con todos los viajeros:</p><input readOnly value={inviteLink}/><button className="primary-button" onClick={copyInvite}>Copiar enlace de invitación</button></div>}
      </section>
      <footer className="footer"><span>feito com ☀ no Brasil</span><span>CHOCOLATE BRASIL · VIAJAR ES COMPARTIR</span></footer>
    </main>
  )

  return (
    <main className="app-shell">
      <div className="sun sun-one"/><div className="sun sun-two"/>
      <header className="topbar"><a className="brand" href="#"><span className="brand-mark">c<span>·</span>b</span><span>chocolate <b>brasil</b></span></a><div className="trip-pill"><span className="live-dot"/> VIAJE COMPARTIDO</div></header>
      <section className="hero"><div className="hero-copy"><div className="eyebrow"><span>☀</span> {trip.name.toUpperCase()}</div><h1>Florianópolis 2027<br/><em>¡Hora de disfrutar!</em></h1><p>Todos los gastos del viaje, en un solo lugar. Sin calculadora, sin discusiones y sin perder tiempo.</p><div className="hero-meta">🌊 Un viaje, un equipo, todo compartido.</div></div><div className="hero-art"><div className="art-sun"/><div className="art-palm palm-left"><i/><b/><b/><b/></div><div className="art-palm palm-right"><i/><b/><b/><b/></div><div className="art-sea"/><div className="art-sand"/><div className="art-umbrella"><i/><b/></div><div className="art-coconut">🥥</div><div className="art-wave">〰 〰 〰</div></div></section>
      <section className="summary-grid"><article className="summary-card total-card"><span className="card-kicker">GASTOS DEL GRUPO</span><div className="summary-number">{money(totalSpent)}</div><div className="summary-foot">🧾 {expenses.length} gastos registrados</div></article><article className="summary-card average-card"><span className="card-kicker">PROMEDIO POR PERSONA</span><div className="summary-number">{money(people.length ? Math.round(totalSpent / people.length) : 0)}</div><div className="summary-foot">🌴 Entre {people.length} viajeros</div></article><article className="summary-card people-card"><span className="card-kicker">EL GRUPO</span><div className="people-card-avatars"><div className="avatar-stack">{people.map((p,i)=>{const position=getAvatarPosition(p.display_name);return <button type="button" className={position?"avatar avatar-photo avatar-tap":`avatar avatar-${colors[i % colors.length]} avatar-tap`} style={avatarStyle(p.display_name)} key={p.id} title={`Ver avatar de ${p.display_name}`} aria-label={`Ver avatar de ${p.display_name}`} onClick={()=>setSelectedAvatar({name:p.display_name,position,icon:icons[i % icons.length]})}>{position?null:icons[i % icons.length]}</button>})}</div>{people.some((p)=>p.id===memberId && p.is_owner) && <button type="button" className="add-person-button" onClick={()=>{setShowGuestForm((v)=>!v);setGuestName('')}} aria-label="Agregar participante" title="Agregar participante">{showGuestForm?'×':'+'}</button>}</div><div className="summary-foot">{people.length} personas compartiendo</div>{showGuestForm && <form className="guest-form" onSubmit={addGuest}><input value={guestName} onChange={(e)=>setGuestName(e.target.value)} placeholder="Nombre del participante" maxLength="40" autoFocus required/><div><button type="submit" className="primary-button" disabled={busy}>{busy?'Sumando…':'Agregar'}</button><button type="button" className="secondary-button" onClick={()=>{setShowGuestForm(false);setGuestName('')}}>Cancelar</button></div></form>}</article></section>
      {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Cerrar">×</button></div>}
      {error && <div className="notice error-notice" role="alert">{error}<button onClick={() => setError('')} aria-label="Cerrar">×</button></div>}
      <section className="content-grid">
        <div className="panel expenses-panel"><div className="panel-heading"><div><span className="section-kicker">EL DÍA A DÍA</span><h2>Gastos del viaje ✳</h2></div><button className="primary-button" onClick={() => { setEditingExpense(null); setTitle(''); setAmount(''); setSelected(people.map(p=>p.id)); setShowForm((v)=>!v) }}>{showForm?'Cerrar':'+ Cargar gasto'}</button></div>
          {(showForm || editingExpense) && <form className="expense-form" onSubmit={editingExpense ? saveExpenseEdit : addExpense}><strong className="form-heading">{editingExpense ? 'Editar gasto' : 'Nuevo gasto'}</strong><label>¿En qué gastaron?<input value={title} onChange={(e)=>setTitle(e.target.value)} placeholder="Ej. Cena en la playa" maxLength="120" required/></label><div className="form-row"><label>Importe (R$)<input type="number" min="0.01" step="0.01" value={amount} onChange={(e)=>setAmount(e.target.value)} placeholder="185,50" required/></label><label>Categoría<select value={category} onChange={(e)=>setCategory(e.target.value)}><option>Comida</option><option>Playa</option><option>Traslados</option><option>Compras</option><option>Alojamiento</option><option>Otros</option></select></label></div><div className="form-row"><label>¿Quién pagó?<select value={payer} onChange={(e)=>setPayer(e.target.value)} required>{people.map((p)=><option key={p.id} value={p.id}>{p.display_name}</option>)}</select></label><label>Fecha<input type="date" value={expenseDate} onChange={(e)=>setExpenseDate(e.target.value)}/></label></div><div className="share-select"><span className="field-title">¿Quiénes comparten este gasto?</span><div className="people-chips">{people.map((p,i)=><button type="button" key={p.id} className={selected.includes(p.id)?'person-chip selected':'person-chip'} onClick={()=>togglePerson(p.id)}>{getAvatarPosition(p.display_name) ? <span className="person-chip-avatar avatar-photo" style={avatarStyle(p.display_name)} /> : icons[i%icons.length]} {p.display_name}<span>{selected.includes(p.id)?'✓':'+'}</span></button>)}</div></div><button className="primary-button submit-button" disabled={busy}>{busy?'Guardando…':editingExpense?'Guardar cambios →':'Guardar gasto →'}</button>{editingExpense && <button type="button" className="secondary-button" onClick={()=>{setEditingExpense(null);setTitle('');setAmount('')}}>Cancelar edición</button>}</form>}
          <div className="expense-list">{expenses.map((e)=>{const paid=people.find((p)=>p.id===e.paid_by);const date=new Date(e.expense_date+'T12:00:00').toLocaleDateString('es-AR',{day:'2-digit',month:'2-digit'});return <article className="expense-row" key={e.id}><div className="expense-icon">{e.category==='Playa'?'🏖️':e.category==='Comida'?'🥥':e.category==='Compras'?'🍍':e.category==='Traslados'?'🚙':e.category==='Alojamiento'?'🏡':'🧾'}</div><div className="expense-description"><strong>{e.title}</strong><span>{e.category} · {date}</span></div><div className="expense-payer"><span>Pagó</span><strong>{paid?.display_name||'—'}</strong></div><div className="expense-amount">{money(Number(e.amount_cents))}</div>{(e.created_by===session?.user?.id || people.some(p=>p.id===memberId && p.is_owner)) && <div className="expense-actions"><button type="button" onClick={()=>startEdit(e)} aria-label={'Editar '+e.title}>Editar</button><button type="button" className="delete-expense" onClick={()=>deleteExpense(e)} aria-label={'Eliminar '+e.title}>Eliminar</button></div>}</article>})}</div>
          {!expenses.length && <div className="all-settled">Todavía no hay gastos. ¡Cargá el primero! 🌴</div>}<div className="panel-bottom-note">Cada gasto se divide únicamente entre las personas seleccionadas. ♡</div>
        </div>
        <aside className="panel balance-panel"><div className="panel-heading balance-heading"><div><span className="section-kicker">TODO EN ORDEN</span><h2>¿Cómo vamos?</h2></div><span className="balance-stamp">R$ BRL</span></div><p className="panel-intro">Lo que puso cada uno y lo que le corresponde pagar.</p><div className="balance-list">{balances.map((p,i)=><div className="balance-person" key={p.id}><button type="button" className={getAvatarPosition(p.display_name)?"avatar avatar-photo avatar-tap":`avatar avatar-${colors[i%colors.length]} avatar-tap`} style={avatarStyle(p.display_name)} aria-label={`Ver avatar de ${p.display_name}`} title={`Ver avatar de ${p.display_name}`} onClick={()=>setSelectedAvatar({name:p.display_name,position:getAvatarPosition(p.display_name),icon:icons[i%icons.length]})}>{getAvatarPosition(p.display_name)?null:icons[i%icons.length]}</button><div className="balance-info"><strong>{p.display_name}</strong><div className="balance-bar"><i style={{width:`${Math.max(5,p.paid/Math.max(...balances.map(x=>x.paid),1)*100)}%`}}/></div><span>Pagó {money(p.paid)}</span></div><div className={p.balance>=0?'balance-value positive':'balance-value negative'}><strong>{p.balance>=0?'+':'−'}{money(Math.abs(p.balance))}</strong><span>{p.balance>=0?'A favor':'Debe'}</span></div></div>)}</div><div className="settlement-box"><span className="settlement-icon">🤝</span><div><strong>Cómo saldar las cuentas</strong><p>La app compensa los saldos para que haya la menor cantidad de transferencias posible.</p></div></div>{settlements.length?<div className="settlement-list">{settlements.map((t,i)=><div className="settlement-row" key={i}><span>{people.find(p=>p.id===t.from)?.display_name} <b>→</b> {people.find(p=>p.id===t.to)?.display_name}<strong>{money(t.amount)}</strong></span><button type="button" className="settlement-paid-button" disabled={busy} onClick={()=>markSettled(t)}>{busy?'Guardando…':'SALDADO ✓'}</button></div>)}</div>:<div className="all-settled">✨ ¡Todo está saldado!</div>}{settlementPayments.length>0&&<div className="settlement-history"><strong>Historial de pagos saldados</strong>{settlementPayments.map((payment)=><div className="settlement-history-row" key={payment.id}><span>{people.find(p=>p.id===payment.from_member_id)?.display_name} → {people.find(p=>p.id===payment.to_member_id)?.display_name}</span><b>{money(payment.amount_cents)}</b><small>{new Date(payment.created_at).toLocaleDateString('es-AR')}</small></div>)}</div>}<div className="balance-legend"><span><i className="legend-green"/> A favor</span><span><i className="legend-coral"/> Tiene que poner</span></div></aside>
      </section>
      <section className="panel invite-panel"><div><span className="section-kicker">SUMÁ A LOS DEMÁS</span><h2>Compartí el viaje 🌴</h2><p className="panel-intro">Todos los que tengan el enlace pueden sumarse y ver los gastos de este grupo.</p></div>{inviteLink&&<div className="invite-created"><input readOnly value={inviteLink}/><button className="primary-button" onClick={copyInvite}>Copiar enlace</button></div>}</section>
      <footer className="footer"><span>feito com ☀ no Brasil</span><span>CHOCOLATE BRASIL · VIAJAR ES COMPARTIR</span><span className="connection"><i/> Compartilhado em tempo real</span></footer>
    {selectedAvatar && <div className="avatar-lightbox" role="dialog" aria-modal="true" aria-label={`Avatar de ${selectedAvatar.name}`} onClick={()=>setSelectedAvatar(null)}><button type="button" className="avatar-lightbox-close" aria-label="Cerrar" onClick={()=>setSelectedAvatar(null)}>×</button><div className="avatar-lightbox-content" onClick={(e)=>e.stopPropagation()}>{selectedAvatar.position?<div className="avatar-lightbox-image" style={{'--avatar-position':selectedAvatar.position}} aria-label={selectedAvatar.name}/>:<div className="avatar-lightbox-image avatar-lightbox-emoji">{selectedAvatar.icon}</div>}<h2>{selectedAvatar.name}</h2><p>CHOCOLATE BRASIL · FLORIANÓPOLIS 2027</p></div></div>}</main>
  )
}
