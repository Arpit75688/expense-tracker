const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Data layer: MongoDB if MONGODB_URI is set, otherwise a local JSON file.
// Dono me same methods hain, isliye routes ko farak nahi padta.
class JsonStore {
  constructor() {
    this.file = process.env.DATA_FILE || path.join(__dirname, '..', 'data.json');
    if (!fs.existsSync(this.file)) fs.writeFileSync(this.file, JSON.stringify({ users: [], expenses: [] }, null, 2));
  }
  read() { return JSON.parse(fs.readFileSync(this.file, 'utf8')); }
  write(data) { fs.writeFileSync(this.file, JSON.stringify(data, null, 2)); }
  async findUserByEmail(email) { return this.read().users.find(u => u.email === email) || null; }
  async createUser(user) { const d = this.read(); const u = { id: crypto.randomUUID(), ...user }; d.users.push(u); this.write(d); return u; }
  async listExpenses(userId) { return this.read().expenses.filter(e => e.userId === userId); }
  async createExpense(expense) { const d = this.read(); const e = { id: crypto.randomUUID(), ...expense }; d.expenses.push(e); this.write(d); return e; }
  async updateExpense(id, userId, patch) {
    const d = this.read(); const i = d.expenses.findIndex(e => e.id === id && e.userId === userId);
    if (i === -1) return null; d.expenses[i] = { ...d.expenses[i], ...patch, id, userId }; this.write(d); return d.expenses[i];
  }
  async deleteExpense(id, userId) {
    const d = this.read(); const before = d.expenses.length;
    d.expenses = d.expenses.filter(e => !(e.id === id && e.userId === userId));
    this.write(d); return d.expenses.length < before;
  }
}

class MongoStore {
  async connect(uri) {
    const { MongoClient } = require('mongodb');
    this.client = new MongoClient(uri); await this.client.connect();
    const db = this.client.db(process.env.MONGODB_DB || 'expense_tracker');
    this.users = db.collection('users'); this.expenses = db.collection('expenses');
    await this.users.createIndex({ email: 1 }, { unique: true });
    return this;
  }
  clean(doc) { if (!doc) return null; const { _id, ...rest } = doc; return { id: _id.toString(), ...rest }; }
  async findUserByEmail(email) { return this.clean(await this.users.findOne({ email })); }
  async createUser(user) { const r = await this.users.insertOne(user); return { id: r.insertedId.toString(), ...user }; }
  async listExpenses(userId) { return (await this.expenses.find({ userId }).toArray()).map(d => this.clean(d)); }
  async createExpense(expense) { const r = await this.expenses.insertOne(expense); return { id: r.insertedId.toString(), ...expense }; }
  async updateExpense(id, userId, patch) {
    const { ObjectId } = require('mongodb');
    const r = await this.expenses.findOneAndUpdate({ _id: new ObjectId(id), userId }, { $set: patch }, { returnDocument: 'after' });
    return this.clean(r);
  }
  async deleteExpense(id, userId) {
    const { ObjectId } = require('mongodb');
    const r = await this.expenses.deleteOne({ _id: new ObjectId(id), userId }); return r.deletedCount > 0;
  }
}

async function createStore() {
  if (process.env.MONGODB_URI) return new MongoStore().connect(process.env.MONGODB_URI);
  return new JsonStore();
}
module.exports = { createStore };
