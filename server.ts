import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

// Server-side Admin Passcode Lock (scrypt + HMAC Bearer tokens)
const SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const ADMIN_LOCK_DIR = path.resolve(__dirname, '.runtime');
const ADMIN_LOCK_FILE = path.resolve(ADMIN_LOCK_DIR, 'admin-lock.json');
const ADMIN_TOKEN_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const MAX_VERIFY_FAILURES = 5;
const VERIFY_LOCK_WINDOW_MS = 5 * 60 * 1000;

interface StoredAdminHash {
  salt: string;
  hash: string;
  updatedAt: number;
}

function readStoredAdminHash(): StoredAdminHash | null {
  try {
    if (!fs.existsSync(ADMIN_LOCK_FILE)) return null;
    const raw = fs.readFileSync(ADMIN_LOCK_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredAdminHash>;
    if (
      typeof parsed.salt === 'string' &&
      parsed.salt.length >= 16 &&
      typeof parsed.hash === 'string' &&
      parsed.hash.length >= 64
    ) {
      return {
        salt: parsed.salt,
        hash: parsed.hash,
        updatedAt: Number(parsed.updatedAt || Date.now()),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function saveStoredAdminHash(record: StoredAdminHash): void {
  fs.mkdirSync(ADMIN_LOCK_DIR, { recursive: true });
  fs.writeFileSync(ADMIN_LOCK_FILE, JSON.stringify(record), {
    encoding: 'utf8',
    mode: 0o600,
  });
}

function hashPassword(password: string): StoredAdminHash {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash, updatedAt: Date.now() };
}

function verifyPasswordAgainstHash(
  password: string,
  stored: StoredAdminHash
): boolean {
  const derived = crypto.scryptSync(password, stored.salt, 64);
  const expected = Buffer.from(stored.hash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function verifyEnvPasscode(password: string, envPasscode: string): boolean {
  const a = crypto.createHash('sha256').update(password, 'utf8').digest();
  const b = crypto.createHash('sha256').update(envPasscode, 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}

function getEnvAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function getAdminLockStatus(): {
  configured: boolean;
  source: 'env' | 'setup' | 'none';
} {
  if (getEnvAdminPasscode().length > 0) {
    return { configured: true, source: 'env' };
  }
  if (readStoredAdminHash()) {
    return { configured: true, source: 'setup' };
  }
  return { configured: false, source: 'none' };
}

function issueAdminToken(): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + ADMIN_TOKEN_TTL_MS;
  const nonce = crypto.randomBytes(16).toString('hex');
  const payload = Buffer.from(
    JSON.stringify({ role: 'admin', exp: expiresAt, nonce }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

function verifyAdminToken(authHeader: string | undefined): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8')
    ) as { role?: string; exp?: number };
    return (
      parsed.role === 'admin' &&
      typeof parsed.exp === 'number' &&
      parsed.exp > Date.now()
    );
  } catch {
    return false;
  }
}

interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  role: 'client' | 'therapist' | 'system';
  ts: number;
}

interface ChatRoom {
  clients: Set<WebSocket>;
  history: ChatMessage[];
}

const rooms = new Map<string, ChatRoom>();

const UNSAFE_PATTERNS = /\b(pin|neno la siri|password|otp|namba ya benki|kadi ya benki)\b/i;
const CONTACT_SHARE_PATTERN = /(\bwhatsapp\b|\bwa\.me\b|\bnamba yangu\b|\bnipigie\b|\+?\d[\d\s-]{7,}\d)/i;

function safeSend(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcast(roomId: string, payload: unknown) {
  const room = rooms.get(roomId);
  if (!room) return;
  for (const client of room.clients) {
    safeSend(client, payload);
  }
}

function getOrCreateRoom(roomId: string): ChatRoom {
  let room = rooms.get(roomId);
  if (!room) {
    room = {
      clients: new Set(),
      history: [
        {
          id: `sys_${Date.now()}`,
          senderId: 'system',
          senderName: 'MassaCare Tz Usalama',
          text: 'Mazungumzo haya ni ya kitaalamu pekee. Usitume namba ya simu/WhatsApp, PIN, au maelezo ya kadi ya benki.',
          role: 'system',
          ts: Date.now(),
        },
      ],
    };
    rooms.set(roomId, room);
  }
  return room;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  // Safe security headers compatible with embedded preview iframe
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
    next();
  });

  // Lightweight per-IP rate limiter for API routes
  const hits = new Map<string, { count: number; resetAt: number }>();
  app.use('/api', (req, res, next) => {
    const ip = req.ip || 'unknown';
    const now = Date.now();
    const record = hits.get(ip);
    if (!record || now > record.resetAt) {
      hits.set(ip, { count: 1, resetAt: now + 60_000 });
      return next();
    }
    record.count += 1;
    if (record.count > 120) {
      return res.status(429).json({ ok: false, error: 'Too many requests' });
    }
    return next();
  });

  // Brute-force lockout tracker for admin password verification
  const adminFailures = new Map<string, { count: number; lockedUntil: number }>();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'MassaCare Tz', rooms: rooms.size });
  });

  // Check whether Admin Password lock is configured (never reveals password/hash)
  app.get('/api/admin/status', (_req, res) => {
    const status = getAdminLockStatus();
    res.json({ ok: true, ...status });
  });

  // One-time Admin Password setup when ADMIN_PASSCODE env is unset and no hash exists
  app.post('/api/admin/setup', (req, res) => {
    const status = getAdminLockStatus();
    if (status.configured) {
      return res.status(409).json({
        ok: false,
        error: 'Password ya Admin tayari imeshawekwa. Tafadhali ingiza password yako.',
      });
    }
    const password =
      typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({
        ok: false,
        error: 'Password ya Admin lazima iwe na angalau herufi 8.',
      });
    }
    try {
      const hashed = hashPassword(password);
      saveStoredAdminHash(hashed);
      const session = issueAdminToken();
      return res.status(201).json({ ok: true, source: 'setup', ...session });
    } catch {
      return res.status(500).json({
        ok: false,
        error: 'Imeshindikana kuhifadhi password ya Admin.',
      });
    }
  });

  // Verify Admin Password (constant-time comparison + brute-force lockout)
  app.post('/api/admin/verify', (req, res) => {
    const ip = req.ip || 'unknown';
    const now = Date.now();
    const attempt = adminFailures.get(ip);
    if (attempt && attempt.lockedUntil > now) {
      const secondsLeft = Math.ceil((attempt.lockedUntil - now) / 1000);
      return res.status(429).json({
        ok: false,
        error: `Majaribio mengi yameshindikana. Subiri sekunde ${secondsLeft} ujaribu tena.`,
      });
    }

    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password) {
      return res.status(400).json({
        ok: false,
        error: 'Tafadhali weka password ya Admin.',
      });
    }

    const envPasscode = getEnvAdminPasscode();
    let valid = false;

    if (envPasscode.length > 0) {
      valid = verifyEnvPasscode(password, envPasscode);
    } else {
      const stored = readStoredAdminHash();
      if (!stored) {
        return res.status(409).json({
          ok: false,
          needsSetup: true,
          error: 'Password ya Admin haijawekwa bado. Tafadhali isajili kwanza.',
        });
      }
      valid = verifyPasswordAgainstHash(password, stored);
    }

    if (!valid) {
      const prevCount = attempt && attempt.lockedUntil <= now ? 0 : attempt?.count || 0;
      const nextCount = prevCount + 1;
      if (nextCount >= MAX_VERIFY_FAILURES) {
        adminFailures.set(ip, {
          count: 0,
          lockedUntil: now + VERIFY_LOCK_WINDOW_MS,
        });
        return res.status(429).json({
          ok: false,
          error: 'Password si sahihi mara 5. Sehemu ya Admin imefungwa kwa dakika 5.',
        });
      }
      adminFailures.set(ip, { count: nextCount, lockedUntil: 0 });
      return res.status(401).json({
        ok: false,
        error: `Password si sahihi. Majaribio yaliyobaki: ${MAX_VERIFY_FAILURES - nextCount}.`,
      });
    }

    adminFailures.delete(ip);
    const session = issueAdminToken();
    return res.json({ ok: true, ...session });
  });

  // Check active Admin Bearer session token
  app.get('/api/admin/session', (req, res) => {
    const valid = verifyAdminToken(req.headers.authorization);
    if (!valid) {
      return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }
    return res.json({ ok: true });
  });

  // Change Admin Password (requires valid Bearer token + current password)
  app.post('/api/admin/change-password', (req, res) => {
    if (!verifyAdminToken(req.headers.authorization)) {
      return res.status(401).json({
        ok: false,
        error: 'Huna ruhusa. Tafadhali ingiza password ya Admin kwanza.',
      });
    }
    if (getEnvAdminPasscode().length > 0) {
      return res.status(400).json({
        ok: false,
        error: 'Password hii inasimamiwa na ADMIN_PASSCODE kwenye Secrets za server.',
      });
    }
    const stored = readStoredAdminHash();
    if (!stored) {
      return res.status(409).json({
        ok: false,
        error: 'Password ya Admin haijawekwa bado.',
      });
    }
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword.trim() : '';

    if (!verifyPasswordAgainstHash(currentPassword, stored)) {
      return res.status(401).json({
        ok: false,
        error: 'Password ya sasa si sahihi.',
      });
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      return res.status(400).json({
        ok: false,
        error: 'Password mpya lazima iwe na angalau herufi 8.',
      });
    }
    try {
      saveStoredAdminHash(hashPassword(newPassword));
      const session = issueAdminToken();
      return res.json({ ok: true, ...session });
    } catch {
      return res.status(500).json({
        ok: false,
        error: 'Imeshindikana kubadili password ya Admin.',
      });
    }
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let activeRoomId: string | null = null;
    let userId = `u_${Math.random().toString(36).slice(2, 10)}`;
    let userName = 'Mteja';

    const leaveRoom = () => {
      if (!activeRoomId) return;
      const room = rooms.get(activeRoomId);
      if (room) {
        room.clients.delete(ws);
      }
      activeRoomId = null;
    };

    ws.on('message', (raw) => {
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(String(raw));
      } catch {
        return;
      }

      const type = String(data.type || '');

      if (type === 'chat:join') {
        leaveRoom();
        const rawRoom = String(data.roomId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
        if (!rawRoom) return;
        userId = String(data.userId || userId).slice(0, 64);
        userName = String(data.userName || 'Mteja').slice(0, 40);
        activeRoomId = rawRoom;
        const room = getOrCreateRoom(rawRoom);
        room.clients.add(ws);
        safeSend(ws, {
          type: 'chat:history',
          roomId: rawRoom,
          messages: room.history,
        });
        return;
      }

      if (type === 'chat:send' && activeRoomId) {
        const text = String(data.text || '').trim().slice(0, 500);
        if (!text) return;
        const room = getOrCreateRoom(activeRoomId);
        const msg: ChatMessage = {
          id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          senderId: userId,
          senderName: userName,
          text,
          role: 'client',
          ts: Date.now(),
        };
        room.history = [...room.history.slice(-80), msg];
        broadcast(activeRoomId, { type: 'chat:message', roomId: activeRoomId, message: msg });

        // Automated real-time safety reminders
        if (UNSAFE_PATTERNS.test(text)) {
          const warning: ChatMessage = {
            id: `sys_${Date.now()}_w`,
            senderId: 'system',
            senderName: 'MassaCare Tz Usalama',
            text: 'Tahadhari ya Usalama: Tafadhali usishiriki PIN, OTP, au neno la siri la benki/M-Pesa kupitia chat.',
            role: 'system',
            ts: Date.now() + 1,
          };
          room.history = [...room.history.slice(-80), warning];
          broadcast(activeRoomId, { type: 'chat:message', roomId: activeRoomId, message: warning });
        } else if (CONTACT_SHARE_PATTERN.test(text)) {
          const warning: ChatMessage = {
            id: `sys_${Date.now()}_c`,
            senderId: 'system',
            senderName: 'MassaCare Tz Usalama',
            text: '⚠️ Tahadhari: Usitume namba ya simu au WhatsApp. Kwa usalama wako, endelea na mazungumzo hapa kwenye MassaCare Tz pekee.',
            role: 'system',
            ts: Date.now() + 1,
          };
          room.history = [...room.history.slice(-80), warning];
          broadcast(activeRoomId, { type: 'chat:message', roomId: activeRoomId, message: warning });
        }
        return;
      }

      if (type === 'chat:leave') {
        leaveRoom();
      }
    });

    ws.on('close', () => {
      leaveRoom();
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`MassaCare Tz server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MassaCare Tz server:', err);
  process.exit(1);
});
