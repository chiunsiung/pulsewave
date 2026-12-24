const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { createServer } = require('../server.js');

let server, port;
test.before(async () => { server = createServer(); await new Promise(r => server.listen(0, r)); port = server.address().port; });
test.after(() => server.close());

const get = path => new Promise((resolve, reject) =>
  http.get({ port, path }, res => { let b = ''; res.on('data', d => b += d); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: b })); }).on('error', reject));

test('GET /health', async () => {
  const r = await get('/health');
  assert.equal(r.status, 200);
  assert.deepEqual(JSON.parse(r.body), { status: 'ok' });
});
test('GET / serves the app', async () => {
  const r = await get('/');
  assert.equal(r.status, 200);
  assert.match(r.headers['content-type'], /text\/html/);
  assert.match(r.body, /Pulsewave/);
});
test('static files get the right type', async () => {
  assert.match((await get('/styles.css')).headers['content-type'], /text\/css/);
  assert.match((await get('/app.js')).headers['content-type'], /javascript/);
});
test('unknown file is 404', async () => assert.equal((await get('/nope.txt')).status, 404));
test('path traversal is blocked', async () => {
  const r = await get('/..%2f..%2fserver.js');
  assert.equal(r.status, 403);
  assert.doesNotMatch(r.body, /createServer/);
});
test('bad URL encoding is 400', async () => assert.equal((await get('/%E0%A4%A')).status, 400));

const getRaw = (path, headers = {}) => new Promise((resolve, reject) =>
  http.get({ port, path, headers }, res => { const c = []; res.on('data', d => c.push(d)); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(c) })); }).on('error', reject));

test('mp3 is served with audio type and range support', async () => {
  const full = await getRaw('/audio/lofi-01.mp3');
  assert.equal(full.status, 200);
  assert.equal(full.headers['content-type'], 'audio/mpeg');
  assert.equal(full.headers['accept-ranges'], 'bytes');
  assert.equal(full.body.length, Number(full.headers['content-length']));
  const part = await getRaw('/audio/lofi-01.mp3', { Range: 'bytes=100-199' });
  assert.equal(part.status, 206);
  assert.equal(part.body.length, 100);
  assert.equal(part.headers['content-range'], `bytes 100-199/${full.body.length}`);
  assert.deepEqual(part.body, full.body.subarray(100, 200));
  const tail = await getRaw('/audio/lofi-01.mp3', { Range: 'bytes=-50' });
  assert.equal(tail.body.length, 50);
  const open = await getRaw('/audio/lofi-01.mp3', { Range: `bytes=${full.body.length - 10}-` });
  assert.equal(open.body.length, 10);
});
test('out-of-range request is 416', async () => {
  const r = await getRaw('/audio/lofi-01.mp3', { Range: 'bytes=99999999-' });
  assert.equal(r.status, 416);
});
