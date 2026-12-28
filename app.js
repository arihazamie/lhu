'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const HOST = process.env.HOST || '0.0.0.0';
const DIST_DIR = path.resolve(__dirname, 'dist');
const INDEX_FILE = path.join(DIST_DIR, 'index.html');
const DATA_DIR = path.resolve(__dirname, 'data');
const SHARED_CONFIG_FILE = path.join(DATA_DIR, 'shared-config.json');
const MAX_API_BODY_BYTES = 512 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

let writeQueue = Promise.resolve();

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function ensureSharedConfigFileSync() {
  ensureDataDir();
  if (!fs.existsSync(SHARED_CONFIG_FILE)) {
    const initial = { templates: {}, officerHistory: [], officerHistoryUpdatedAt: 0 };
    fs.writeFileSync(SHARED_CONFIG_FILE, JSON.stringify(initial, null, 2), 'utf8');
  }
}

function readSharedConfigSync() {
  try {
    if (!fs.existsSync(SHARED_CONFIG_FILE)) {
      return { templates: {}, officerHistory: [], officerHistoryUpdatedAt: 0 };
    }
    const raw = fs.readFileSync(SHARED_CONFIG_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { templates: {}, officerHistory: [], officerHistoryUpdatedAt: 0 };
    }
    return {
      templates:
        parsed.templates && typeof parsed.templates === 'object' ? parsed.templates : {},
      officerHistory: Array.isArray(parsed.officerHistory) ? parsed.officerHistory : [],
      officerHistoryUpdatedAt:
        typeof parsed.officerHistoryUpdatedAt === 'number'
          ? parsed.officerHistoryUpdatedAt
          : 0,
    };
  } catch {
    return { templates: {}, officerHistory: [], officerHistoryUpdatedAt: 0 };
  }
}

function sanitizeHistoryList(list) {
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (typeof item !== 'string') continue;
    const cleaned = item.trim().replace(/\s+/g, ' ');
    if (!cleaned) continue;
    const lower = cleaned.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    out.push(cleaned);
    if (out.length >= 50) break;
  }
  return out;
}

function mergeSharedConfig(existing, incoming) {
  const nextTemplates = { ...(existing.templates || {}) };
  if (incoming.templates && typeof incoming.templates === 'object') {
    for (const [key, val] of Object.entries(incoming.templates)) {
      if (!val || typeof val !== 'object') continue;
      const prevVal = nextTemplates[key];
      const prevTs = prevVal && typeof prevVal.updatedAt === 'number' ? prevVal.updatedAt : 0;
      const nextTs = typeof val.updatedAt === 'number' ? val.updatedAt : Date.now();
      if (nextTs >= prevTs) {
        nextTemplates[key] = { ...val, updatedAt: nextTs };
      }
    }
  }

  let nextHistory = Array.isArray(existing.officerHistory) ? existing.officerHistory : [];
  let nextHistoryTs =
    typeof existing.officerHistoryUpdatedAt === 'number' ? existing.officerHistoryUpdatedAt : 0;

  if (Array.isArray(incoming.officerHistory)) {
    const incomingTs =
      typeof incoming.officerHistoryUpdatedAt === 'number'
        ? incoming.officerHistoryUpdatedAt
        : Date.now();
    if (incomingTs >= nextHistoryTs) {
      nextHistory = sanitizeHistoryList(incoming.officerHistory);
      nextHistoryTs = incomingTs;
    }
  }

  return {
    templates: nextTemplates,
    officerHistory: nextHistory,
    officerHistoryUpdatedAt: nextHistoryTs,
  };
}

function writeSharedConfigQueued(incoming) {
  writeQueue = writeQueue.then(() => {
    ensureDataDir();
    const existing = readSharedConfigSync();
    const merged = mergeSharedConfig(existing, incoming);
    const tempFile = `${SHARED_CONFIG_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tempFile, JSON.stringify(merged, null, 2), 'utf8');
    fs.renameSync(tempFile, SHARED_CONFIG_FILE);
    return merged;
  });
  return writeQueue;
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body, 'utf8'),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_API_BODY_BYTES) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', (err) => reject(err));
  });
}

function sendFile(res, filePath, isHead) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const isImmutableAsset = filePath.startsWith(path.join(DIST_DIR, 'assets') + path.sep);

  fs.stat(filePath, (statErr, stat) => {
    if (statErr || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stat.size,
      'Cache-Control': isImmutableAsset
        ? 'public, max-age=31536000, immutable'
        : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });

    if (isHead) {
      res.end();
      return;
    }

    const stream = fs.createReadStream(filePath);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      }
      res.end('Internal Server Error');
    });
    stream.pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  let pathname = '/';
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    pathname = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  if (pathname === '/api/shared-config') {
    if (req.method === 'GET') {
      sendJson(res, 200, readSharedConfigSync());
      return;
    }
    if (req.method === 'PUT' || req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        if (!body || typeof body !== 'object') {
          sendJson(res, 400, { error: 'Invalid config payload' });
          return;
        }
        const saved = await writeSharedConfigQueued(body);
        sendJson(res, 200, saved);
      } catch (err) {
        sendJson(res, 400, { error: err instanceof Error ? err.message : 'Bad Request' });
      }
      return;
    }
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  const relativePath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const candidate = path.resolve(DIST_DIR, relativePath);

  // Reject directory traversal outside dist/
  if (candidate !== DIST_DIR && !candidate.startsWith(DIST_DIR + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  const isHead = req.method === 'HEAD';
  fs.stat(candidate, (err, stat) => {
    if (!err && stat.isFile()) {
      sendFile(res, candidate, isHead);
      return;
    }

    if (path.extname(candidate)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    sendFile(res, INDEX_FILE, isHead);
  });
});

// Support CWP Unix socket (e.g. PORT=/path/to/app.sock), Passenger, and TCP port
ensureSharedConfigFileSync();
const listenTarget =
  process.env.PORT ||
  process.env.SOCKET ||
  process.env.SOCKET_PATH ||
  process.env.UNIX_SOCKET ||
  3000;

const isUnixSocket = typeof listenTarget === 'string' && listenTarget.startsWith('/');

if (isUnixSocket) {
  if (fs.existsSync(listenTarget)) {
    try {
      fs.unlinkSync(listenTarget);
    } catch {
      // Ignore if socket cannot be removed before bind
    }
  }
  server.listen(listenTarget, () => {
    try {
      fs.chmodSync(listenTarget, 0o666);
    } catch {
      // Ignore permission change errors on managed sockets
    }
    console.log(`LHU BBKK server listening on Unix socket ${listenTarget}`);
  });
} else {
  const numericPort = Number(listenTarget);
  if (!Number.isNaN(numericPort) && numericPort > 0) {
    server.listen(numericPort, HOST, () => {
      console.log(`LHU BBKK server listening on http://${HOST}:${numericPort}`);
    });
  } else {
    server.listen(listenTarget, () => {
      console.log(`LHU BBKK server listening on ${listenTarget}`);
    });
  }
}

function shutdown() {
  server.close(() => {
    if (isUnixSocket && fs.existsSync(listenTarget)) {
      try {
        fs.unlinkSync(listenTarget);
      } catch {
        // Ignore cleanup failure on exit
      }
    }
    process.exit(0);
  });
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
