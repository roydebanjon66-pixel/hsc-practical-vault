#!/usr/bin/env node
'use strict';

/**
 * Zero-dependency local preview server for HSC 2027 Science Practical Vault.
 * Serves `docs/` (GitHub Pages frontend) and simulates the 3 Supabase Edge Functions
 * (`/api/verify-code`, `/api/check-session`, `/api/get-practical`) in memory using
 * `local-content/` and demo promo code `ROY-DEMO-2027`.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT || 3000);
const DOCS_DIR = path.resolve(__dirname, '..', 'docs');
const CONTENT_DIR = path.resolve(__dirname, '..', 'local-content');

const DEMO_CODES = new Set(['ROY-DEMO-2027', 'ROY-GPA5-2027', 'ROY-CHAI-2027', 'ROY-MAGGI-2027', 'ROY-VIVA-2027']);
const SIGNED_TTL_SECONDS = 300;
const MAX_ATTEMPTS = 10;
const WINDOW_MS = 10 * 60 * 1000;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml'
};

const claimedCodes = new Map(); // code -> { buyerName, tokenHash, reclaimCount }
const sessionsByHash = new Map();
const signedAssets = new Map();
const ipAttempts = new Map();

function sha256(val) {
  return crypto.createHash('sha256').update(String(val)).digest('hex');
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(payload));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8').trim();
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function extractToken(req, body) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return String(body?.token || '').trim();
}

function extractDeviceId(req, body) {
  return String(req.headers['x-device-id'] || body?.deviceId || '').trim();
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || '/', `http://localhost:${PORT}`);
  const urlPath = urlObj.pathname;

  if (urlPath === '/api/verify-code' && req.method === 'POST') {
    const ip = req.socket?.remoteAddress || '127.0.0.1';
    const now = Date.now();
    const rec = ipAttempts.get(ip);
    if (!rec || now - rec.windowStart > WINDOW_MS) {
      ipAttempts.set(ip, { count: 1, windowStart: now });
    } else {
      rec.count += 1;
      if (rec.count > MAX_ATTEMPTS) {
        return sendJson(res, 429, { success: false, message: 'TOO MANY ATTEMPTS! WAIT A FEW MINUTES.' });
      }
    }

    try {
      const body = await readJson(req);
      const code = String(body.code || '').trim().toUpperCase();
      const buyerName = String(body.buyerName || '').replace(/\s+/g, ' ').trim();
      const deviceId = extractDeviceId(req, body);

      if (buyerName.length < 2 || buyerName.length > 40) {
        return sendJson(res, 400, { success: false, message: 'PLEASE ENTER YOUR NAME (2-40 CHARS)!' });
      }
      if (!code) return sendJson(res, 400, { success: false, message: 'INVALID PROMO CODE!' });
      if (!deviceId || deviceId.length < 8) {
        return sendJson(res, 400, { success: false, message: 'DEVICE SIGNATURE MISSING!' });
      }
      if (!DEMO_CODES.has(code)) return sendJson(res, 404, { success: false, message: 'INVALID PROMO CODE!' });

      const existing = claimedCodes.get(code);
      const normName = buyerName.toLowerCase();
      if (existing) {
        if (existing.buyerName.toLowerCase() !== normName) {
          return sendJson(res, 409, {
            success: false,
            message: 'CODE ALREADY USED! USE ORIGINAL NAME TO RE-LOGIN.'
          });
        }
        if (existing.reclaimCount >= 3) {
          return sendJson(res, 409, {
            success: false,
            message: 'MAX DEVICE SWITCHES REACHED! CONTACT ROY.'
          });
        }
        sessionsByHash.delete(existing.tokenHash);
      }

      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = sha256(rawToken);
      const reclaimCount = existing ? existing.reclaimCount + 1 : 0;
      const canonicalName = existing ? existing.buyerName : buyerName;
      claimedCodes.set(code, { buyerName: canonicalName, tokenHash, reclaimCount });
      sessionsByHash.set(tokenHash, {
        codeLast4: code.slice(-4),
        buyerName: canonicalName,
        deviceHash: sha256(deviceId),
        usedAt: new Date().toISOString()
      });

      return sendJson(res, 200, {
        success: true,
        reclaimed: Boolean(existing),
        switchesRemaining: Math.max(0, 3 - reclaimCount),
        token: rawToken,
        codeLast4: code.slice(-4),
        buyerName: canonicalName,
        message: existing
          ? 'WELCOME BACK! PREVIOUS SESSION CLOSED.'
          : 'ACCESS GRANTED! VAULT UNLOCKED.'
      });
    } catch {
      return sendJson(res, 400, { success: false, message: 'INVALID REQUEST PAYLOAD' });
    }
  }

  if (urlPath === '/api/check-session') {
    const body = req.method === 'POST' ? await readJson(req).catch(() => ({})) : {};
    const token = extractToken(req, body);
    const deviceId = extractDeviceId(req, body);
    const session = token ? sessionsByHash.get(sha256(token)) : null;
    if (!session) return sendJson(res, 401, { success: false, valid: false, message: 'SESSION EXPIRED OR INVALID' });
    if (session.deviceHash && (!deviceId || sha256(deviceId) !== session.deviceHash)) {
      return sendJson(res, 401, { success: false, valid: false, message: 'DEVICE MISMATCH! LOCKED TO ORIGINAL DEVICE.' });
    }
    return sendJson(res, 200, {
      success: true,
      valid: true,
      codeLast4: session.codeLast4,
      buyerName: session.buyerName,
      unlockedAt: session.usedAt
    });
  }

  if (urlPath === '/api/get-practical') {
    const body = req.method === 'POST' ? await readJson(req).catch(() => ({})) : {};
    const token = extractToken(req, body);
    const deviceId = extractDeviceId(req, body);
    const session = token ? sessionsByHash.get(sha256(token)) : null;
    if (!session) return sendJson(res, 401, { success: false, message: 'UNAUTHORIZED' });
    if (session.deviceHash && (!deviceId || sha256(deviceId) !== session.deviceHash)) {
      return sendJson(res, 401, { success: false, message: 'DEVICE MISMATCH! LOCKED TO ORIGINAL DEVICE.' });
    }

    const subject = String(body.subject || urlObj.searchParams.get('subject') || '').trim();
    const paper = String(body.paper || urlObj.searchParams.get('paper') || '').trim();
    const practicalId = String(body.practicalId || urlObj.searchParams.get('practicalId') || '').trim();

    if (!subject || !paper || !practicalId || /[\\/]|\.\./.test(`${subject}${paper}${practicalId}`)) {
      return sendJson(res, 400, { success: false, message: 'INVALID PRACTICAL PATH' });
    }

    const pracDir = path.normalize(path.join(CONTENT_DIR, subject, paper, practicalId));
    if (!pracDir.startsWith(CONTENT_DIR) || !fs.existsSync(pracDir)) {
      return sendJson(res, 404, { success: false, message: 'PRACTICAL NOT FOUND' });
    }

    const listImages = (dir, prefix = '') => {
      if (!fs.existsSync(dir)) return [];
      return fs
        .readdirSync(dir, { withFileTypes: true })
        .filter((d) => d.isFile() && /\.(jpg|jpeg|png)$/i.test(d.name))
        .map((d) => d.name)
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
        .map((name) => (prefix ? `${prefix}/${name}` : name));
    };

    const textFiles = [
      ...listImages(path.join(pracDir, 'text'), 'text'),
      ...listImages(pracDir)
    ];
    const figFiles = listImages(path.join(pracDir, 'figures'), 'figures');

    const expiresAt = Date.now() + SIGNED_TTL_SECONDS * 1000;
    const signPath = (relPath) => {
      const sig = crypto.randomBytes(16).toString('hex');
      signedAssets.set(sig, { relPath, expiresAt });
      return { path: relPath, url: `/preview-signed/${sig}` };
    };

    return sendJson(res, 200, {
      success: true,
      expiresInSeconds: SIGNED_TTL_SECONDS,
      expiresAt,
      codeLast4: session.codeLast4,
      buyerName: session.buyerName,
      textUrls: textFiles.map((rel) => signPath(`${subject}/${paper}/${practicalId}/${rel}`)),
      figureUrls: figFiles.map((rel) => signPath(`${subject}/${paper}/${practicalId}/${rel}`))
    });
  }

  if (urlPath.startsWith('/preview-signed/')) {
    const sig = urlPath.replace('/preview-signed/', '');
    const record = signedAssets.get(sig);
    if (!record || Date.now() > record.expiresAt) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Signed preview URL expired');
    }
    const safeFile = path.normalize(path.join(CONTENT_DIR, record.relPath));
    if (!safeFile.startsWith(CONTENT_DIR) || !fs.existsSync(safeFile)) {
      res.writeHead(404);
      return res.end('Not found');
    }
    res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=300' });
    return fs.createReadStream(safeFile).pipe(res);
  }

  const relPath = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const safePath = path.normalize(path.join(DOCS_DIR, relPath));
  if (!safePath.startsWith(DOCS_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.readFile(safePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not Found');
    }
    const ext = path.extname(safePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  });
});

let activePort = PORT;

server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE' && activePort < PORT + 10) {
    activePort += 1;
    server.listen(activePort, '127.0.0.1');
    return;
  }
  throw err;
});

server.listen(activePort, '127.0.0.1', () => {
  console.log(`HSC 2027 Practical Vault (Local Preview) running at http://localhost:${activePort}`);
  console.log(`Demo promo codes: ${Array.from(DEMO_CODES).join(', ')}`);
});
