const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, 'public');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.mp4': 'video/mp4', '.png': 'image/png',
};

const derive = (pw, salt) => new Promise((ok, no) => crypto.scrypt(pw, salt, 64, (e, k) => (e ? no(e) : ok(k))));

// Email + password accounts, kept in <dataDir>/users.json (outside /public).
function createAuth(dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });
  const usersFile = path.join(dataDir, 'users.json'), secretFile = path.join(dataDir, 'secret');
  if (!fs.existsSync(secretFile)) fs.writeFileSync(secretFile, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
  const secret = fs.readFileSync(secretFile, 'utf8');
  const users = fs.existsSync(usersFile) ? JSON.parse(fs.readFileSync(usersFile, 'utf8')) : {};
  const sign = v => crypto.createHmac('sha256', secret).update(v).digest('base64url');
  const fails = new Map();

  function reply(req, res, code, body, email) {
    const h = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
    if (email !== undefined) {                       // set the session cookie, or clear it when email is ''
      const v = Buffer.from(JSON.stringify([email, Date.now() + 7 * 864e5])).toString('base64url');
      const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
      h['Set-Cookie'] = `sid=${email ? v + '.' + sign(v) : ''}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${email ? 604800 : 0}${secure}`;
    }
    res.writeHead(code, h);
    res.end(JSON.stringify(body));
  }

  return {
    loggedIn(req) {
      const m = /(?:^|; )sid=([\w-]+)\.([\w-]+)/.exec(req.headers.cookie || '');
      if (!m || sign(m[1]) !== m[2]) return false;
      const [email, expires] = JSON.parse(Buffer.from(m[1], 'base64url'));
      return expires > Date.now() && Object.hasOwn(users, email);
    },
    async handle(req, res, route) {
      if (route === '/api/logout') return reply(req, res, 200, {}, '');
      let raw = '';
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 2000) return reply(req, res, 413, { error: 'Too large' });
      }
      let body;
      try { body = JSON.parse(raw); } catch {}
      const email = String(body?.email || '').trim().toLowerCase(), pw = String(body?.password || '');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || pw.length < 8) {
        return reply(req, res, 400, { error: 'Enter a valid email and a password of 8+ characters.' });
      }
      if (route === '/api/register') {
        const salt = crypto.randomBytes(16).toString('hex'), key = (await derive(pw, salt)).toString('hex');
        if (Object.hasOwn(users, email)) return reply(req, res, 409, { error: 'That email is already registered.' });
        users[email] = { salt, key };
        fs.writeFileSync(usersFile, JSON.stringify(users), { mode: 0o600 });
        return reply(req, res, 201, {}, email);
      }
      let f = fails.get(email);
      if (!f || f.until < Date.now()) f = { n: 0, until: Date.now() + 9e5 };
      if (f.n >= 10) return reply(req, res, 429, { error: 'Too many tries. Wait 15 minutes.' });
      const user = Object.hasOwn(users, email) ? users[email] : null;
      const key = await derive(pw, user ? user.salt : 'none');
      if (user && crypto.timingSafeEqual(key, Buffer.from(user.key, 'hex'))) {
        fails.delete(email);
        return reply(req, res, 200, {}, email);
      }
      f.n++; fails.set(email, f);
      reply(req, res, 401, { error: 'Wrong email or password.' });
    },
  };
}

function createServer({ dataDir = process.env.DATA_DIR || path.join(__dirname, 'data') } = {}) {
  const auth = createAuth(dataDir);
  return http.createServer((req, res) => {
    let p;
    try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); }
    catch { res.writeHead(400); return res.end('Bad request'); }

    if (p === '/health') {                       // used by monitors / load balancers
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end('{"status":"ok"}');
    }
    if (req.method === 'POST' && /^\/api\/(login|register|logout)$/.test(p)) {
      return auth.handle(req, res, p).catch(e => {
        console.error(e.message);
        if (!res.headersSent) res.writeHead(500);
        res.end();
      });
    }
    if (p !== '/login.html' && !auth.loggedIn(req)) { res.writeHead(302, { Location: '/login.html' }); return res.end(); }
    if (p.endsWith('/')) p += 'index.html';
    const file = path.normalize(path.join(ROOT, p));
    if (!file.startsWith(ROOT + path.sep)) {     // block ../ tricks
      res.writeHead(403); return res.end('Forbidden');
    }
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404); return res.end('Not found'); }
      const ext = path.extname(file);
      const h = { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Accept-Ranges': 'bytes',
        'X-Content-Type-Options': 'nosniff', 'Cache-Control': ['.mp3', '.wav', '.mp4'].includes(ext) ? 'private, max-age=86400' : 'no-cache' };
      let start = 0, end = st.size - 1, code = 200;
      const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
      if (m && (m[1] || m[2])) {                       // browsers ask for byte ranges so seeking works
        if (m[1] === '') { start = Math.max(0, st.size - Number(m[2])); }
        else { start = Number(m[1]); if (m[2] !== '') end = Math.min(end, Number(m[2])); }
        if (start > end || start >= st.size) { res.writeHead(416, { 'Content-Range': 'bytes */' + st.size }); return res.end(); }
        code = 206; h['Content-Range'] = `bytes ${start}-${end}/${st.size}`;
      }
      h['Content-Length'] = end - start + 1;
      res.writeHead(code, h);
      fs.createReadStream(file, { start, end }).on('error', () => res.destroy()).pipe(res);
    });
  });
}

if (require.main === module) {
  const port = process.env.PORT || 3000;
  createServer().listen(port, () => console.log('Pulsewave running on port ' + port));
}
module.exports = { createServer };
