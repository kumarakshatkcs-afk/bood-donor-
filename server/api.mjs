import express from 'express';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const BLOOD_GROUPS = new Set(['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']);
const COOKIE_NAME = 'lifestream_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function parseCookies(cookieHeader = '') {
  const cookies = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      cookies[key] = decodeURIComponent(val);
    }
  }
  return cookies;
}

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password, salt, storedHash) {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(storedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function setSessionCookie(res, token, req) {
  const isProd = process.env.NODE_ENV === 'production' && req.secure;
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ];
  if (isProd) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

function formatUserRow(row, includeEmail = true) {
  const location =
    typeof row.lat === 'number' && typeof row.lng === 'number'
      ? { lat: row.lat, lng: row.lng, geohash: row.geohash || '' }
      : null;

  return {
    uid: row.id,
    displayName: row.name,
    name: row.name,
    email: includeEmail ? row.email : null,
    photoURL: null,
    bloodGroup: row.blood_group,
    isDonor: Boolean(row.is_donor),
    location,
    lastDonationDate: row.last_donation_date || null,
    createdAt: row.created_at,
  };
}

function initDatabase(dbPath) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      blood_group TEXT NOT NULL,
      is_donor INTEGER NOT NULL DEFAULT 1,
      lat REAL,
      lng REAL,
      geohash TEXT,
      last_donation_date TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS sos_requests (
      id TEXT PRIMARY KEY,
      requester_id TEXT NOT NULL,
      blood_group TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      accuracy REAL,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL,
      FOREIGN KEY (requester_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS donations (
      id TEXT PRIMARY KEY,
      donor_id TEXT NOT NULL,
      donor_name TEXT NOT NULL,
      blood_group TEXT NOT NULL,
      unit_code TEXT NOT NULL UNIQUE,
      current_step INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'in_progress',
      lat REAL,
      lng REAL,
      screening_json TEXT,
      donation_json TEXT,
      testing_json TEXT,
      storage_json TEXT,
      distribution_json TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (donor_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);
  return db;
}

function safeParseJson(value) {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function formatDonationRow(row) {
  return {
    id: row.id,
    donorId: row.donor_id,
    donorName: row.donor_name,
    bloodGroup: row.blood_group,
    unitCode: row.unit_code,
    currentStep: row.current_step,
    status: row.status,
    location: typeof row.lat === 'number' && typeof row.lng === 'number' ? { lat: row.lat, lng: row.lng } : null,
    screening: safeParseJson(row.screening_json),
    donation: safeParseJson(row.donation_json),
    testing: safeParseJson(row.testing_json),
    storage: safeParseJson(row.storage_json),
    distribution: safeParseJson(row.distribution_json),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function generateUnitCode() {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `LS-${year}-${suffix}`;
}

function getStorageRule(component) {
  if (component === 'Platelets') return { min: 20, max: 24, days: 5 };
  if (component === 'Plasma') return { min: -30, max: -18, days: 365 };
  return { min: 2, max: 6, days: 35 };
}

export function createApiApp(dbPath = path.resolve(process.cwd(), 'data', 'lifestream.sqlite')) {
  const db = initDatabase(dbPath);
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  const getSessionUser = (req) => {
    const cookies = parseCookies(req.headers.cookie || '');
    const token = cookies[COOKIE_NAME];
    if (!token) return null;
    const now = Date.now();
    const row = db
      .prepare(
        `SELECT u.*, s.token AS session_token, s.expires_at
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token = ?`
      )
      .get(token);
    if (!row) return null;
    if (row.expires_at <= now) {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
      return null;
    }
    return row;
  };

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, database: 'sqlite' });
  });

  app.get('/api/auth/me', (req, res) => {
    const row = getSessionUser(req);
    if (!row) {
      res.json({ user: null });
      return;
    }
    res.json({ user: formatUserRow(row, true) });
  });

  app.post('/api/auth/signup', (req, res) => {
    try {
      const name = String(req.body?.name || '').trim();
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      const bloodGroup = String(req.body?.bloodGroup || 'O+').trim().toUpperCase();
      const loc = req.body?.location;

      if (!name || name.length > 100) {
        res.status(400).json({ error: 'Enter your full name (max 100 characters).' });
        return;
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Enter a valid email address.' });
        return;
      }
      if (password.length < 6) {
        res.status(400).json({ error: 'Choose a password with at least 6 characters.' });
        return;
      }
      if (!BLOOD_GROUPS.has(bloodGroup)) {
        res.status(400).json({ error: 'Select a valid blood group.' });
        return;
      }

      const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
      if (existing) {
        res.status(409).json({ error: 'An account already exists for this email. Sign in instead.' });
        return;
      }

      const lat = typeof loc?.lat === 'number' && Number.isFinite(loc.lat) ? loc.lat : null;
      const lng = typeof loc?.lng === 'number' && Number.isFinite(loc.lng) ? loc.lng : null;
      const geohash = typeof loc?.geohash === 'string' ? loc.geohash.slice(0, 12) : null;

      const id = crypto.randomUUID();
      const salt = crypto.randomBytes(16).toString('hex');
      const passwordHash = hashPassword(password, salt);
      const createdAt = new Date().toISOString();

      db.prepare(
        `INSERT INTO users (id, name, email, password_hash, salt, blood_group, is_donor, lat, lng, geohash, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`
      ).run(id, name, email, passwordHash, salt, bloodGroup, lat, lng, geohash, createdAt);

      const token = crypto.randomBytes(32).toString('hex');
      db.prepare('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run(
        token,
        id,
        createdAt,
        Date.now() + SESSION_TTL_MS
      );

      setSessionCookie(res, token, req);
      const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
      res.status(201).json({ user: formatUserRow(userRow, true) });
    } catch (err) {
      console.error('Signup error:', err);
      res.status(500).json({ error: 'Unable to create account right now.' });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');

      if (!email || !password) {
        res.status(400).json({ error: 'Enter your email and password.' });
        return;
      }

      const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
      if (!row || !verifyPassword(password, row.salt, row.password_hash)) {
        res.status(401).json({ error: 'Email or password is incorrect. Check your details and try again.' });
        return;
      }

      const token = crypto.randomBytes(32).toString('hex');
      db.prepare('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run(
        token,
        row.id,
        new Date().toISOString(),
        Date.now() + SESSION_TTL_MS
      );

      setSessionCookie(res, token, req);
      res.json({ user: formatUserRow(row, true) });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Unable to sign in right now.' });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    try {
      const cookies = parseCookies(req.headers.cookie || '');
      const token = cookies[COOKIE_NAME];
      if (token) {
        db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
      }
      clearSessionCookie(res);
      res.json({ ok: true });
    } catch (err) {
      console.error('Logout error:', err);
      res.status(500).json({ error: 'Unable to sign out right now.' });
    }
  });

  app.get('/api/donors', (req, res) => {
    try {
      const current = getSessionUser(req);
      const rows = db
        .prepare('SELECT * FROM users WHERE is_donor = 1 ORDER BY created_at DESC')
        .all();
      const donors = rows.map((row) => formatUserRow(row, Boolean(current && current.id === row.id)));
      res.json({ donors });
    } catch (err) {
      console.error('List donors error:', err);
      res.status(500).json({ error: 'Could not fetch donors.' });
    }
  });

  app.put('/api/donors/me', (req, res) => {
    const current = getSessionUser(req);
    if (!current) {
      res.status(401).json({ error: 'Please sign in first.' });
      return;
    }

    try {
      const bloodGroup = req.body?.bloodGroup
        ? String(req.body.bloodGroup).trim().toUpperCase()
        : current.blood_group;
      if (!BLOOD_GROUPS.has(bloodGroup)) {
        res.status(400).json({ error: 'Invalid blood group.' });
        return;
      }

      const isDonor = typeof req.body?.isDonor === 'boolean' ? (req.body.isDonor ? 1 : 0) : current.is_donor;
      const loc = req.body?.location;
      const lat =
        typeof loc?.lat === 'number' && Number.isFinite(loc.lat) ? loc.lat : current.lat;
      const lng =
        typeof loc?.lng === 'number' && Number.isFinite(loc.lng) ? loc.lng : current.lng;
      const geohash =
        typeof loc?.geohash === 'string' ? loc.geohash.slice(0, 12) : current.geohash;
      const lastDonationDate =
        typeof req.body?.lastDonationDate === 'string'
          ? req.body.lastDonationDate
          : current.last_donation_date;

      db.prepare(
        `UPDATE users
         SET blood_group = ?, is_donor = ?, lat = ?, lng = ?, geohash = ?, last_donation_date = ?
         WHERE id = ?`
      ).run(bloodGroup, isDonor, lat, lng, geohash, lastDonationDate, current.id);

      const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(current.id);
      res.json({ user: formatUserRow(updated, true) });
    } catch (err) {
      console.error('Update donor error:', err);
      res.status(500).json({ error: 'Could not update donor location.' });
    }
  });

  app.get('/api/sos', (_req, res) => {
    try {
      const rows = db
        .prepare(
          `SELECT r.*, u.name AS requester_name
           FROM sos_requests r
           JOIN users u ON u.id = r.requester_id
           WHERE r.status = 'active'
           ORDER BY r.created_at DESC
           LIMIT 50`
        )
        .all();

      res.json({
        requests: rows.map((r) => ({
          id: r.id,
          requesterId: r.requester_id,
          requesterName: r.requester_name,
          bloodGroup: r.blood_group,
          location: { lat: r.lat, lng: r.lng, accuracy: r.accuracy },
          status: r.status,
          createdAt: r.created_at,
        })),
      });
    } catch (err) {
      console.error('List SOS error:', err);
      res.status(500).json({ error: 'Could not load SOS alerts.' });
    }
  });

  app.post('/api/sos', (req, res) => {
    const current = getSessionUser(req);
    if (!current) {
      res.status(401).json({ error: 'Please sign in to broadcast an emergency SOS.' });
      return;
    }

    try {
      const bloodGroup = String(req.body?.bloodGroup || current.blood_group).trim().toUpperCase();
      const lat = req.body?.location?.lat;
      const lng = req.body?.location?.lng;
      const accuracy = typeof req.body?.location?.accuracy === 'number' ? req.body.location.accuracy : null;

      if (!BLOOD_GROUPS.has(bloodGroup)) {
        res.status(400).json({ error: 'Select a valid blood group.' });
        return;
      }
      if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) {
        res.status(400).json({ error: 'Valid GPS coordinates are required to send an SOS.' });
        return;
      }

      const id = crypto.randomUUID();
      const createdAt = new Date().toISOString();
      db.prepare(
        `INSERT INTO sos_requests (id, requester_id, blood_group, lat, lng, accuracy, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 'active', ?)`
      ).run(id, current.id, bloodGroup, lat, lng, accuracy, createdAt);

      res.status(201).json({
        request: {
          id,
          requesterId: current.id,
          requesterName: current.name,
          bloodGroup,
          location: { lat, lng, accuracy },
          status: 'active',
          createdAt,
        },
      });
    } catch (err) {
      console.error('Create SOS error:', err);
      res.status(500).json({ error: 'Could not broadcast SOS alert.' });
    }
  });

  app.patch('/api/sos/:id', (req, res) => {
    const current = getSessionUser(req);
    if (!current) {
      res.status(401).json({ error: 'Please sign in first.' });
      return;
    }

    const status = String(req.body?.status || '');
    if (status !== 'resolved' && status !== 'cancelled') {
      res.status(400).json({ error: 'Invalid status.' });
      return;
    }

    const existing = db.prepare('SELECT * FROM sos_requests WHERE id = ?').get(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'SOS request not found.' });
      return;
    }
    if (existing.requester_id !== current.id) {
      res.status(403).json({ error: 'You can only update your own SOS requests.' });
      return;
    }

    db.prepare('UPDATE sos_requests SET status = ? WHERE id = ?').run(status, req.params.id);
    res.json({ ok: true, id: req.params.id, status });
  });

  app.get('/api/donations/me', (req, res) => {
    const current = getSessionUser(req);
    if (!current) {
      res.status(401).json({ error: 'Please sign in to view your donation journey.' });
      return;
    }

    const rows = db
      .prepare('SELECT * FROM donations WHERE donor_id = ? ORDER BY updated_at DESC LIMIT 20')
      .all(current.id);
    res.json({ donations: rows.map(formatDonationRow) });
  });

  app.post('/api/donations', (req, res) => {
    const current = getSessionUser(req);
    if (!current) {
      res.status(401).json({ error: 'Please sign in to start a donation journey.' });
      return;
    }

    try {
      const bloodGroup = String(req.body?.bloodGroup || current.blood_group).trim().toUpperCase();
      if (!BLOOD_GROUPS.has(bloodGroup)) {
        res.status(400).json({ error: 'Invalid blood group.' });
        return;
      }

      const loc = req.body?.location;
      const lat = typeof loc?.lat === 'number' && Number.isFinite(loc.lat) ? loc.lat : current.lat;
      const lng = typeof loc?.lng === 'number' && Number.isFinite(loc.lng) ? loc.lng : current.lng;
      const id = crypto.randomUUID();
      const unitCode = generateUnitCode();
      const now = new Date().toISOString();

      db.prepare(
        `INSERT INTO donations (id, donor_id, donor_name, blood_group, unit_code, current_step, status, lat, lng, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 1, 'in_progress', ?, ?, ?, ?)`
      ).run(id, current.id, current.name, bloodGroup, unitCode, lat, lng, now, now);

      const created = db.prepare('SELECT * FROM donations WHERE id = ?').get(id);
      res.status(201).json({ donation: formatDonationRow(created) });
    } catch (err) {
      console.error('Create donation error:', err);
      res.status(500).json({ error: 'Could not start donation journey.' });
    }
  });

  app.patch('/api/donations/:id/step', (req, res) => {
    const current = getSessionUser(req);
    if (!current) {
      res.status(401).json({ error: 'Please sign in first.' });
      return;
    }

    const row = db.prepare('SELECT * FROM donations WHERE id = ?').get(req.params.id);
    if (!row) {
      res.status(404).json({ error: 'Donation journey not found.' });
      return;
    }
    if (row.donor_id !== current.id) {
      res.status(403).json({ error: 'You can only update your own donation journey.' });
      return;
    }

    const step = Number(req.body?.step);
    const data = req.body?.data || {};
    const now = new Date().toISOString();

    if (!Number.isInteger(step) || step < 2 || step > 6) {
      res.status(400).json({ error: 'Step must be between 2 and 6.' });
      return;
    }
    if (step > row.current_step + 1) {
      res.status(400).json({ error: `Complete step ${row.current_step + 1} before proceeding to step ${step}.` });
      return;
    }

    try {
      if (step === 2) {
        const age = Number(data.age);
        const weightKg = Number(data.weightKg);
        const hemoglobin = Number(data.hemoglobin);
        const pulseBpm = Number(data.pulseBpm);
        const temperatureC = Number(data.temperatureC);
        const systolicBp = Number(data.systolicBp);
        const noInfectionConfirmed = Boolean(data.noInfectionConfirmed);

        const issues = [];
        if (!Number.isFinite(age) || age < 18 || age > 65) issues.push('Age must be between 18 and 65 years.');
        if (!Number.isFinite(weightKg) || weightKg < 45) issues.push('Weight must be at least 45 kg.');
        if (!Number.isFinite(hemoglobin) || hemoglobin < 12.5) issues.push('Hemoglobin must be at least 12.5 g/dL.');
        if (!Number.isFinite(pulseBpm) || pulseBpm < 50 || pulseBpm > 100) issues.push('Pulse must be between 50 and 100 bpm.');
        if (!Number.isFinite(temperatureC) || temperatureC < 36.0 || temperatureC > 37.5) issues.push('Temperature must be between 36.0°C and 37.5°C.');
        if (!Number.isFinite(systolicBp) || systolicBp < 90 || systolicBp > 160) issues.push('Systolic BP must be between 90 and 160 mmHg.');
        if (!noInfectionConfirmed) issues.push('Confirm no recent fever or infectious illness.');

        if (issues.length > 0) {
          res.status(400).json({ error: issues.join(' ') });
          return;
        }

        const screening = {
          age,
          weightKg,
          hemoglobin,
          pulseBpm,
          temperatureC,
          systolicBp,
          noInfectionConfirmed,
          passed: true,
          screenedAt: now,
        };
        const nextStep = Math.max(row.current_step, 2);
        db.prepare(
          'UPDATE donations SET screening_json = ?, current_step = ?, updated_at = ? WHERE id = ?'
        ).run(JSON.stringify(screening), nextStep, now, row.id);
      } else if (step === 3) {
        const volumeMl = Number(data.volumeMl);
        const center = String(data.donationCenter || '').trim();
        if (volumeMl !== 350 && volumeMl !== 450) {
          res.status(400).json({ error: 'Select a standard collection volume (350 mL or 450 mL).' });
          return;
        }
        if (!center) {
          res.status(400).json({ error: 'Enter the donation center or hospital name.' });
          return;
        }

        const donationInfo = {
          volumeMl,
          donationCenter: center.slice(0, 120),
          collectedAt: now,
          notes: String(data.notes || '').trim().slice(0, 200),
        };
        const nextStep = Math.max(row.current_step, 3);
        db.prepare(
          'UPDATE donations SET donation_json = ?, current_step = ?, updated_at = ? WHERE id = ?'
        ).run(JSON.stringify(donationInfo), nextStep, now, row.id);
        db.prepare('UPDATE users SET last_donation_date = ? WHERE id = ?').run(now.slice(0, 10), current.id);
      } else if (step === 4) {
        const validTests = ['Negative', 'Reactive'];
        const tests = {
          hiv: String(data.hivTest || 'Negative'),
          hbv: String(data.hbvTest || 'Negative'),
          hcv: String(data.hcvTest || 'Negative'),
          syphilis: String(data.syphilisTest || 'Negative'),
          malaria: String(data.malariaTest || 'Negative'),
        };
        const component = String(data.component || 'Whole Blood');
        const validComponents = ['Whole Blood', 'Red Cells (PRBC)', 'Platelets', 'Plasma'];
        if (!validComponents.includes(component)) {
          res.status(400).json({ error: 'Select a valid blood component.' });
          return;
        }
        for (const [k, v] of Object.entries(tests)) {
          if (!validTests.includes(v)) {
            res.status(400).json({ error: `Invalid result for ${k.toUpperCase()} test.` });
            return;
          }
        }
        const allNegative = Object.values(tests).every((v) => v === 'Negative');
        const testing = {
          ...tests,
          bloodGroupVerified: row.blood_group,
          component,
          cleared: allNegative,
          testedAt: now,
        };
        if (!allNegative) {
          db.prepare(
            "UPDATE donations SET testing_json = ?, status = 'quarantined', updated_at = ? WHERE id = ?"
          ).run(JSON.stringify(testing), now, row.id);
          res.status(400).json({
            error: 'One or more infectious disease tests are reactive. Unit has been quarantined and cannot move to storage.',
            donation: formatDonationRow(db.prepare('SELECT * FROM donations WHERE id = ?').get(row.id)),
          });
          return;
        }
        const nextStep = Math.max(row.current_step, 4);
        db.prepare(
          "UPDATE donations SET testing_json = ?, current_step = ?, status = 'in_progress', updated_at = ? WHERE id = ?"
        ).run(JSON.stringify(testing), nextStep, now, row.id);
      } else if (step === 5) {
        const testing = safeParseJson(row.testing_json);
        const component = testing?.component || 'Whole Blood';
        const rule = getStorageRule(component);
        const temperatureC = Number(data.temperatureC);
        const storageUnit = String(data.storageUnit || '').trim();

        if (!storageUnit) {
          res.status(400).json({ error: 'Enter the blood bank fridge/storage unit ID.' });
          return;
        }
        if (!Number.isFinite(temperatureC) || temperatureC < rule.min || temperatureC > rule.max) {
          res.status(400).json({
            error: `For ${component}, cold-chain temperature must be between ${rule.min}°C and ${rule.max}°C.`,
          });
          return;
        }

        const expiryDate = new Date(Date.now() + rule.days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
        const storage = {
          storageUnit: storageUnit.slice(0, 80),
          component,
          temperatureC,
          requiredRange: `${rule.min}°C to ${rule.max}°C`,
          expiryDate,
          storedAt: now,
        };
        const nextStep = Math.max(row.current_step, 5);
        db.prepare(
          'UPDATE donations SET storage_json = ?, current_step = ?, updated_at = ? WHERE id = ?'
        ).run(JSON.stringify(storage), nextStep, now, row.id);
      } else if (step === 6) {
        const hospitalName = String(data.hospitalName || '').trim();
        if (!hospitalName) {
          res.status(400).json({ error: 'Select or enter the destination hospital.' });
          return;
        }
        const distribution = {
          hospitalName: hospitalName.slice(0, 140),
          hospitalLat: typeof data.hospitalLat === 'number' ? data.hospitalLat : null,
          hospitalLng: typeof data.hospitalLng === 'number' ? data.hospitalLng : null,
          distanceKm: typeof data.distanceKm === 'number' ? data.distanceKm : null,
          transportMethod: String(data.transportMethod || 'Cold-Chain Courier').slice(0, 80),
          recipientRef: String(data.recipientRef || 'Hospital Blood Bank').slice(0, 100),
          dispatchedAt: now,
        };
        db.prepare(
          "UPDATE donations SET distribution_json = ?, current_step = 6, status = 'delivered', updated_at = ? WHERE id = ?"
        ).run(JSON.stringify(distribution), now, row.id);
      }

      const updated = db.prepare('SELECT * FROM donations WHERE id = ?').get(row.id);
      res.json({ donation: formatDonationRow(updated) });
    } catch (err) {
      console.error('Update donation step error:', err);
      res.status(500).json({ error: 'Could not save this step.' });
    }
  });

  app.delete('/api/donations/:id', (req, res) => {
    const current = getSessionUser(req);
    if (!current) {
      res.status(401).json({ error: 'Please sign in first.' });
      return;
    }
    const row = db.prepare('SELECT * FROM donations WHERE id = ?').get(req.params.id);
    if (!row) {
      res.status(404).json({ error: 'Donation journey not found.' });
      return;
    }
    if (row.donor_id !== current.id) {
      res.status(403).json({ error: 'You can only delete your own donation journey.' });
      return;
    }
    db.prepare('DELETE FROM donations WHERE id = ?').run(row.id);
    res.json({ ok: true });
  });

  return app;
}
