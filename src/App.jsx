import { useMemo, useState } from 'react'
import { isSupabaseConfigured } from './lib/supabase'

const initialPeople = [
  { id: 'ana', name: 'Ana', emoji: '👒', color: 'mint' },
  { id: 'marcos', name: 'Marcos', emoji: '🕶️', color: 'blue' },
  { id: 'sofi', name: 'Sofi', emoji: '🍉', color: 'pink' },
  { id: 'leo', name: 'Leo', emoji: '🌴', color: 'yellow' },
]

const initialExpenses = [
  { id: 1, title: 'Almuerzo frente al mar', category: 'Comida', icon: '🥥', amount: 68500, paidBy: 'ana', sharedBy: ['ana', 'marcos', 'sofi', 'leo'], date: 'Hoy' },
  { id: 2, title: 'Sombrilla y reposeras', category: 'Playa', icon: '🏖️', amount: 24000, paidBy: 'marcos', sharedBy: ['ana', 'marcos', 'sofi', 'leo'], date: 'Hoy' },
  { id: 3, title: 'Supermercado', category: 'Compras', icon: '🍍', amount: 38200, paidBy: 'sofi', sharedBy: ['ana', 'sofi', 'leo'], date: 'Ayer' },
]

const money = (value) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(value)

export default function App() {
  const [people, setPeople] = useState(initialPeople)
  const [expenses, setExpenses] = useState(initialExpenses)
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [payer, setPayer] = useState('ana')
  const [selected, setSelected] = useState(initialPeople.map((person) => person.id))
  const [category, setCategory] = useState('Comida')
  const [notice, setNotice] = useState('')

  const totals = useMemo(() => {
    const result = Object.fromEntries(people.map((person) => [person.id, { paid: 0, share: 0 }]))
    expenses.forEach((expense) => {
      if (result[expense.paidBy]) result[expense.paidBy].paid += expense.amount
      const basePart = Math.floor(expense.amount / expense.sharedBy.length)
      const remainder = expense.amount % expense.sharedBy.length
      expense.sharedBy.forEach((id, index) => {
        if (result[id]) result[id].share += basePart + (index < remainder ? 1 : 0)
      })
    })
    return result
  }, [expenses, people])

  const totalSpent = expenses.reduce((sum, expense) => sum + expense.amount, 0)
  const average = people.length ? totalSpent / people.length : 0
  const balances = people.map((person) => ({ ...person, balance: totals[person.id].paid - totals[person.id].share }))
  const settlements = (() => {
    const creditors = balances.filter((person) => person.balance > 0).map((person) => ({ id: person.id, amount: person.balance }))
    const debtors = balances.filter((person) => person.balance < 0).map((person) => ({ id: person.id, amount: Math.abs(person.balance) }))
    const transfers = []
    let creditorIndex = 0
    let debtorIndex = 0
    while (creditorIndex < creditors.length && debtorIndex < debtors.length) {
      const amount = Math.min(creditors[creditorIndex].amount, debtors[debtorIndex].amount)
      if (amount > 0) transfers.push({ from: debtors[debtorIndex].id, to: creditors[creditorIndex].id, amount })
      creditors[creditorIndex].amount -= amount
      debtors[debtorIndex].amount -= amount
      if (creditors[creditorIndex].amount === 0) creditorIndex += 1
      if (debtors[debtorIndex].amount === 0) debtorIndex += 1
    }
    return transfers
  })()
  const maxPaid = Math.max(...people.map((person) => totals[person.id].paid), 1)

  function addExpense(event) {
    event.preventDefault()
    const numericAmount = Number(amount)
    if (!title.trim() || !numericAmount || numericAmount <= 0 || selected.length === 0) {
      setNotice('Completá el concepto, el importe y al menos una persona.')
      return
    }
    setExpenses((current) => [{
      id: Date.now(),
      title: title.trim(),
      category,
      icon: category === 'Comida' ? '🥥' : category === 'Playa' ? '🏖️' : category === 'Traslados' ? '🚙' : '🛍️',
      amount: numericAmount,
      paidBy: payer,
      sharedBy: selected,
      date: 'Ahora',
    }, ...current])
    setTitle('')
    setAmount('')
    setSelected(people.map((person) => person.id))
    setShowForm(false)
    setNotice('¡Gasto agregado! Los saldos se actualizaron.')
  }

  function togglePerson(id) {
    setSelected((current) => current.includes(id) ? current.filter((personId) => personId !== id) : [...current, id])
  }

  return (
    <main className="app-shell">
      <div className="sun sun-one" /><div className="sun sun-two" />
      <header className="topbar">
        <a className="brand" href="#"><span className="brand-mark">c<span>·</span>b</span><span>chocolate <b>brasil</b></span></a>
        <div className="trip-pill"><span className="live-dot" /> VIAJE COMPARTIDO</div>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span>☀</span> FLORIANÓPOLIS · BRASIL</div>
          <h1>Vacaciones lindas.<br /><em>Cuentas claras.</em></h1>
          <p>Todos los gastos del viaje, en un solo lugar. Sin calculadora, sin discusiones y sin perder tiempo.</p>
          <div className="hero-meta"><span>🌊</span> Un viaje, un equipo, todo compartido.</div>
        </div>
        <div className="hero-art" aria-label="Ilustración tropical de playa">
          <div className="art-sun" />
          <div className="art-palm palm-left"><i /><b /><b /><b /></div>
          <div className="art-palm palm-right"><i /><b /><b /><b /></div>
          <div className="art-sea" /><div className="art-sand" />
          <div className="art-umbrella"><i /><b /></div>
          <div className="art-coconut">🥥</div>
          <div className="art-wave">〰 〰 〰</div>
        </div>
      </section>

      <section className="summary-grid">
        <article className="summary-card total-card">
          <span className="card-kicker">GASTOS DEL GRUPO</span>
          <div className="summary-number">{money(totalSpent)}</div>
          <div className="summary-foot"><span className="mini-icon">🧾</span> {expenses.length} gastos registrados</div>
        </article>
        <article className="summary-card average-card">
          <span className="card-kicker">PROMEDIO POR PERSONA</span>
          <div className="summary-number">{money(average)}</div>
          <div className="summary-foot"><span className="mini-icon">🌴</span> Entre {people.length} viajeros</div>
        </article>
        <article className="summary-card people-card">
          <span className="card-kicker">EL GRUPO</span>
          <div className="avatar-stack">{people.map((person) => <span className={`avatar avatar-${person.color}`} key={person.id}>{person.emoji}</span>)}</div>
          <div className="summary-foot">{people.length} personas compartiendo</div>
        </article>
      </section>

      {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Cerrar">×</button></div>}

      <section className="content-grid">
        <div className="panel expenses-panel">
          <div className="panel-heading">
            <div><span className="section-kicker">EL DÍA A DÍA</span><h2>Gastos del viaje <span className="heading-spark">✳</span></h2></div>
            <button className="primary-button" onClick={() => setShowForm((value) => !value)}>{showForm ? 'Cerrar' : '+ Cargar gasto'}</button>
          </div>

          {showForm && <form className="expense-form" onSubmit={addExpense}>
            <label>¿En qué gastaron?<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Ej. Cena en la playa" autoFocus /></label>
            <div className="form-row">
              <label>Importe (ARS)<input type="number" min="1" step="1" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="25000" /></label>
              <label>Categoría<select value={category} onChange={(event) => setCategory(event.target.value)}><option>Comida</option><option>Playa</option><option>Traslados</option><option>Compras</option></select></label>
            </div>
            <label>¿Quién pagó?<select value={payer} onChange={(event) => setPayer(event.target.value)}>{people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label>
            <div className="share-select"><span className="field-title">¿Quiénes comparten este gasto?</span><div className="people-chips">{people.map((person) => <button type="button" key={person.id} className={selected.includes(person.id) ? 'person-chip selected' : 'person-chip'} onClick={() => togglePerson(person.id)}>{person.emoji} {person.name}<span>{selected.includes(person.id) ? '✓' : '+'}</span></button>)}</div></div>
            <button className="primary-button submit-button" type="submit">Guardar gasto <span>→</span></button>
          </form>}

          <div className="expense-list">
            {expenses.map((expense) => {
              const paidBy = people.find((person) => person.id === expense.paidBy)
              return <article className="expense-row" key={expense.id}>
                <div className="expense-icon">{expense.icon}</div>
                <div className="expense-description"><strong>{expense.title}</strong><span>{expense.category} · {expense.date}</span></div>
                <div className="expense-payer"><span>Pagó</span><strong>{paidBy?.name ?? '—'}</strong></div>
                <div className="expense-amount">{money(expense.amount)}</div>
              </article>
            })}
          </div>
          <div className="panel-bottom-note">Cada gasto se divide únicamente entre las personas seleccionadas. <span>♡</span></div>
        </div>

        <aside className="panel balance-panel">
          <div className="panel-heading balance-heading"><div><span className="section-kicker">TODO EN ORDEN</span><h2>¿Cómo vamos?</h2></div><span className="balance-stamp">R$ / $</span></div>
          <p className="panel-intro">Lo que puso cada uno y lo que le corresponde pagar.</p>
          <div className="balance-list">{balances.map((person) => {
            const balance = person.balance
            return <div className="balance-person" key={person.id}>
              <div className={`avatar avatar-${person.color}`}>{person.emoji}</div>
              <div className="balance-info"><strong>{person.name}</strong><div className="balance-bar"><i style={{ width: `${Math.max(5, totals[person.id].paid / maxPaid * 100)}%` }} /></div><span>Pagó {money(totals[person.id].paid)}</span></div>
              <div className={balance >= 0 ? 'balance-value positive' : 'balance-value negative'}><strong>{balance >= 0 ? '+' : '−'}{money(Math.abs(balance))}</strong><span>{balance >= 0 ? 'A favor' : 'Debe'}</span></div>
            </div>
          })}</div>
          <div className="settlement-box"><span className="settlement-icon">🤝</span><div><strong>Cómo saldar las cuentas</strong><p>La app compensa los saldos para que haya la menor cantidad de transferencias posible.</p></div></div>
          {settlements.length > 0 ? <div className="settlement-list">{settlements.map((transfer, index) => {
            const from = people.find((person) => person.id === transfer.from)
            const to = people.find((person) => person.id === transfer.to)
            return <div className="settlement-row" key={index}><span>{from?.name} <b>→</b> {to?.name}</span><strong>{money(transfer.amount)}</strong></div>
          })}</div> : <div className="all-settled">✨ ¡Todo está saldado!</div>}
          <div className="balance-legend"><span><i className="legend-green" /> A favor</span><span><i className="legend-coral" /> Tiene que poner</span></div>
        </aside>
      </section>

      <footer className="footer"><span>feito com ☀ no Brasil</span><span>CHOCOLATE BRASIL <b>·</b> VIAJAR ES COMPARTIR</span><span className={isSupabaseConfigured ? 'connection connected' : 'connection'}><i /> {isSupabaseConfigured ? 'Conexión lista para configurar' : 'Modo de diseño'}</span></footer>
    </main>
  )
}
