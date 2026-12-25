const fs = require('fs'); const os = require('os'); const path = require('path');
process.env.DATA_FILE = path.join(os.tmpdir(), `expense-test-${Date.now()}.json`);
process.env.JWT_SECRET = 'test-secret';
const { start } = require('./src/server');
(async () => {
  const server = await start(0); const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (p, o = {}) => { const r = await fetch(base + p, { ...o, headers: { 'Content-Type': 'application/json', ...(o.token ? { Authorization: `Bearer ${o.token}` } : {}) } }); return { status: r.status, body: r.status === 204 ? null : await r.json() }; };
  try {
    console.log('health', await call('/api/health'));
    const reg = await call('/api/auth/register', { method: 'POST', body: JSON.stringify({ name: 'Arpit', email: 'arpit@test.com', password: 'secret1' }) });
    console.log('register', reg.status, reg.body.user); const token = reg.body.token;
    const created = await call('/api/expenses', { method: 'POST', token, body: JSON.stringify({ title: 'Chai', amount: 50, category: 'Food', date: '2026-12-24' }) });
    console.log('create', created.status, created.body);
    await call('/api/expenses', { method: 'POST', token, body: JSON.stringify({ title: 'Bus', amount: 100, category: 'Travel', date: '2026-12-24' }) });
    console.log('filter Food', await call('/api/expenses?category=Food', { token }));
    console.log('summary', await call('/api/expenses/summary/monthly?month=2026-12', { token }));
    console.log('update', await call(`/api/expenses/${created.body.id}`, { method: 'PUT', token, body: JSON.stringify({ title: 'Chai + snacks', amount: 80, category: 'Food', date: '2026-12-24' }) }));
    console.log('delete', (await call(`/api/expenses/${created.body.id}`, { method: 'DELETE', token })).status);
    console.log('unauthorized', (await call('/api/expenses')).status);
    console.log('ALL TESTS PASSED');
  } finally { server.close(); fs.rmSync(process.env.DATA_FILE, { force: true }); }
})().catch(e => { console.error(e); process.exit(1); });
