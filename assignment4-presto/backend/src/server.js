import cors from 'cors';
import express from 'express';
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';

const PORT = Number(process.env.PORT || 5005);

/** @type {Map<string, { saltHex: string; hashHex: string; name: string }>} */
const users = new Map();

/** @type {Map<string, string>} token -> email */
const sessions = new Map();

/** @type {Map<string, { presentations: unknown[] }>} */
const stores = new Map();

function hashPassword(password, saltHex) {
  const salt = Buffer.from(saltHex, 'hex');
  return scryptSync(password, salt, 64);
}

function registerUser(emailKey, password, name) {
  if (users.has(emailKey)) {
    throw new Error('Email is already registered');
  }
  const saltHex = randomBytes(16).toString('hex');
  const hash = hashPassword(password, saltHex);
  users.set(emailKey, { saltHex, hashHex: hash.toString('hex'), name });
  stores.set(emailKey, { presentations: [] });
}

function verifyUser(emailKey, password) {
  const u = users.get(emailKey);
  if (!u) return false;
  const hash = hashPassword(password, u.saltHex);
  const expected = Buffer.from(u.hashHex, 'hex');
  return hash.length === expected.length && timingSafeEqual(hash, expected);
}

function createSession(email) {
  const token = `${randomUUID()}${randomUUID()}`.replace(/-/g, '');
  sessions.set(token, email);
  return token;
}

function authMiddleware(req, res, next) {
  const h = req.headers.authorization;
  if (!h || !h.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  const token = h.slice(7).trim();
  const email = sessions.get(token);
  if (!email) {
    return res.status(401).json({ error: 'Session expired. Please log in again.' });
  }
  req.userEmail = email;
  req.token = token;
  next();
}

const app = express();
app.use(
  cors({
    origin: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
);
app.use(express.json({ limit: '20mb' }));

app.post('/admin/auth/register', (req, res) => {
  try {
    const { email, password, name } = req.body || {};
    if (!email || !password || !name) {
      return res.status(400).json({ error: 'Please provide email, password, and name.' });
    }
    if (typeof email !== 'string' || typeof password !== 'string' || typeof name !== 'string') {
      return res.status(400).json({ error: 'Invalid request payload' });
    }
    const key = email.trim().toLowerCase();
    registerUser(key, password, name.trim());
    const token = createSession(key);
    return res.json({ token });
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Registration failed';
    return res.status(400).json({ error: message });
  }
});

app.post('/admin/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Please provide email and password.' });
  }
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Invalid request payload' });
  }
  const key = email.trim().toLowerCase();
  if (!verifyUser(key, password)) {
    return res.status(400).json({ error: 'Invalid email or password' });
  }
  const token = createSession(key);
  return res.json({ token });
});

app.post('/admin/auth/logout', authMiddleware, (req, res) => {
  sessions.delete(req.token);
  return res.json({});
});

app.get('/store', authMiddleware, (req, res) => {
  const data = stores.get(req.userEmail) || { presentations: [] };
  return res.json({ presentations: data.presentations });
});

app.put('/store', authMiddleware, (req, res) => {
  const { store } = req.body || {};
  if (!store || typeof store !== 'object') {
    return res.status(400).json({ error: 'Invalid store payload' });
  }
  const presentations = Array.isArray(store.presentations) ? store.presentations : [];
  stores.set(req.userEmail, { presentations });
  return res.json({});
});

app.use((err, _req, res, _next) => {
  console.error(err);
  return res.status(500).json({ error: 'Server error' });
});

app.listen(PORT, () => {
  console.log(`Presto backend listening on http://localhost:${PORT}`);
});
