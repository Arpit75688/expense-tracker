const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { createStore } = require('./store');

const app = express();
app.use(cors());
app.use(express.json());

const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-change-me';
const CATEGORIES = ['Food', 'Travel', 'Shopping', 'Bills', 'Health', 'Entertainment', 'Other'];
let store;

// Password kabhi plain text me save nahi karte — salt + scrypt hash.
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}
function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), crypto.scryptSync(password, salt, 64));
}
function auth(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return res.status(401).json({ error: 'Login required' });
  try { req.user = jwt.verify(header.slice(7), JWT_SECRET); next(); }
  catch { return res.status(401).json({ error: 'Invalid or expired token' }); }
}
function validateExpense(body) {
  const title = String(body.title || '').trim();
  const amount = Number(body.amount);
  const category = body.category || 'Other';
  const date = body.date || new Date().toISOString().slice(0, 10);
  if (!title) return { error: 'Title is required' };
  if (!Number.isFinite(amount) || amount <= 0) return { error: 'Amount must be greater than 0' };
  if (!CATEGORIES.includes(category)) return { error: 'Invalid category' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: 'Date must be YYYY-MM-DD' };
  return { value: { title, amount, category, date, note: String(body.note || '').trim() } };
}

app.get('/api/health', (req, res) => res.json({ ok: true, service: 'expense-tracker' }));

app.post('/api/auth/register', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || password.length < 6) {
      return res.status(400).json({ error: 'Name, valid email and 6+ character password required' });
    }
    if (await store.findUserByEmail(email)) return res.status(409).json({ error: 'Email already registered' });
    const user = await store.createUser({ name, email, passwordHash: hashPassword(password) });
    const token = jwt.sign({ id: user.id, email }, JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ token, user: { id: user.id, name, email } });
  } catch (err) { next(err); }
});

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const user = await store.findUserByEmail(email);
    if (!user || !verifyPassword(String(req.body.password || ''), user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const token = jwt.sign({ id: user.id, email }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: user.id, name: user.name, email } });
  } catch (err) { next(err); }
});

app.get('/api/expenses', auth, async (req, res, next) => {
  try {
    let expenses = await store.listExpenses(req.user.id);
    if (req.query.category) expenses = expenses.filter(e => e.category === req.query.category);
    if (req.query.month) expenses = expenses.filter(e => e.date.startsWith(req.query.month));
    expenses.sort((a, b) => b.date.localeCompare(a.date));
    res.json(expenses);
  } catch (err) { next(err); }
});

app.post('/api/expenses', auth, async (req, res, next) => {
  try {
    const { error, value } = validateExpense(req.body);
    if (error) return res.status(400).json({ error });
    res.status(201).json(await store.createExpense({ ...value, userId: req.user.id }));
  } catch (err) { next(err); }
});

app.put('/api/expenses/:id', auth, async (req, res, next) => {
  try {
    const { error, value } = validateExpense(req.body);
    if (error) return res.status(400).json({ error });
    const updated = await store.updateExpense(req.params.id, req.user.id, value);
    if (!updated) return res.status(404).json({ error: 'Expense not found' });
    res.json(updated);
  } catch (err) { next(err); }
});

app.delete('/api/expenses/:id', auth, async (req, res, next) => {
  try {
    if (!(await store.deleteExpense(req.params.id, req.user.id))) return res.status(404).json({ error: 'Expense not found' });
    res.status(204).send();
  } catch (err) { next(err); }
});

// Monthly summary: total + category-wise total. month = YYYY-MM
app.get('/api/expenses/summary/monthly', auth, async (req, res, next) => {
  try {
    const month = req.query.month || new Date().toISOString().slice(0, 7);
    const expenses = (await store.listExpenses(req.user.id)).filter(e => e.date.startsWith(month));
    const byCategory = {};
    let total = 0;
    for (const e of expenses) { total += e.amount; byCategory[e.category] = (byCategory[e.category] || 0) + e.amount; }
    res.json({ month, total, count: expenses.length, byCategory });
  } catch (err) { next(err); }
});

app.use((err, req, res, next) => { console.error(err); res.status(500).json({ error: 'Server error' }); });

async function start(port = process.env.PORT || 4000) {
  store = await createStore();
  return app.listen(port, () => console.log(`Expense Tracker API: http://127.0.0.1:${port}`));
}
if (require.main === module) start();
module.exports = { app, start };
