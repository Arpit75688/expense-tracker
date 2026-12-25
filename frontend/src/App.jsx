import { useEffect, useState } from 'react';

const CATEGORIES = ['Food', 'Travel', 'Shopping', 'Bills', 'Health', 'Entertainment', 'Other'];
const emptyForm = { title: '', amount: '', category: 'Food', date: new Date().toISOString().slice(0, 10), note: '' };

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });
  const [isRegister, setIsRegister] = useState(false);
  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [filter, setFilter] = useState('All');
  const [error, setError] = useState('');

  async function api(path, options = {}) {
    const res = await fetch(path, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }
    });
    if (res.status === 204) return null;
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Something went wrong');
    return data;
  }

  async function load() {
    if (!token) return;
    const month = new Date().toISOString().slice(0, 7);
    setExpenses(await api(filter === 'All' ? '/api/expenses' : `/api/expenses?category=${filter}`));
    setSummary(await api(`/api/expenses/summary/monthly?month=${month}`));
  }
  useEffect(() => { load().catch(e => setError(e.message)); }, [token, filter]);

  async function handleAuth(e) {
    e.preventDefault(); setError('');
    try {
      const data = await api(`/api/auth/${isRegister ? 'register' : 'login'}`, {
        method: 'POST', body: JSON.stringify(authForm)
      });
      localStorage.setItem('token', data.token); setToken(data.token);
    } catch (err) { setError(err.message); }
  }

  async function handleSubmit(e) {
    e.preventDefault(); setError('');
    try {
      const body = JSON.stringify({ ...form, amount: Number(form.amount) });
      if (editingId) await api(`/api/expenses/${editingId}`, { method: 'PUT', body });
      else await api('/api/expenses', { method: 'POST', body });
      setForm(emptyForm); setEditingId(null); await load();
    } catch (err) { setError(err.message); }
  }

  async function remove(id) { await api(`/api/expenses/${id}`, { method: 'DELETE' }); await load(); }
  function logout() { localStorage.removeItem('token'); setToken(''); setExpenses([]); }

  if (!token) return (
    <main className="card">
      <h1>Expense Tracker</h1>
      <form onSubmit={handleAuth}>
        {isRegister && <input placeholder="Name" value={authForm.name} onChange={e => setAuthForm({ ...authForm, name: e.target.value })} required />}
        <input placeholder="Email" type="email" value={authForm.email} onChange={e => setAuthForm({ ...authForm, email: e.target.value })} required />
        <input placeholder="Password" type="password" value={authForm.password} onChange={e => setAuthForm({ ...authForm, password: e.target.value })} required />
        <button>{isRegister ? 'Create account' : 'Login'}</button>
      </form>
      {error && <p className="error">{error}</p>}
      <button className="link" onClick={() => setIsRegister(!isRegister)}>{isRegister ? 'Already have an account? Login' : 'New user? Register'}</button>
    </main>
  );

  return (
    <main className="wrap">
      <header><h1>Expense Tracker</h1><button onClick={logout}>Logout</button></header>
      {summary && <section className="card"><h2>This month: ₹{summary.total}</h2><p>{summary.count} expenses</p>
        <ul>{Object.entries(summary.byCategory).map(([c, v]) => <li key={c}>{c}: ₹{v}</li>)}</ul></section>}
      <form className="card" onSubmit={handleSubmit}>
        <h2>{editingId ? 'Edit expense' : 'Add expense'}</h2>
        <input placeholder="Title" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required />
        <input placeholder="Amount" type="number" min="1" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} required />
        <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
          {CATEGORIES.map(c => <option key={c}>{c}</option>)}
        </select>
        <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} required />
        <input placeholder="Note (optional)" value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} />
        <button>{editingId ? 'Update' : 'Add'}</button>
        {error && <p className="error">{error}</p>}
      </form>
      <label>Filter: <select value={filter} onChange={e => setFilter(e.target.value)}>
        <option>All</option>{CATEGORIES.map(c => <option key={c}>{c}</option>)}
      </select></label>
      <ul className="list">{expenses.map(e => (
        <li key={e.id}><span><b>{e.title}</b> — ₹{e.amount} · {e.category} · {e.date}</span>
          <span><button onClick={() => { setForm(e); setEditingId(e.id); }}>Edit</button>
          <button onClick={() => remove(e.id)}>Delete</button></span></li>
      ))}</ul>
    </main>
  );
}
