const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const TRACKS = require('../public/tracks.js');
const { coverSvg, trending } = require('../public/player.js');

test('catalog is valid lofi with unique ids', () => {
  assert.equal(TRACKS.length, 8);
  assert.equal(new Set(TRACKS.map(t => t.id)).size, TRACKS.length);
  for (const t of TRACKS) {
    assert.equal(t.genre, 'Lofi');
    assert.ok(t.title && t.artist && ['chill', 'focus', 'night'].includes(t.mood), t.id);
  }
});

test('every song file exists and is a real MP3', () => {
  for (const t of TRACKS) {
    const f = path.join(__dirname, '..', 'public', t.src);
    assert.ok(fs.existsSync(f), 'missing ' + t.src);
    const buf = fs.readFileSync(f);
    assert.ok(buf.length > 100000, t.src + ' too small');
    const head = buf.subarray(0, 3).toString('latin1');
    assert.ok(head === 'ID3' || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0), t.src + ' is not mp3');
  }
});

test('every song has its own non-empty cover image', () => {
  const seen = new Set();
  for (const t of TRACKS) {
    const uri = coverSvg(t);
    assert.match(uri, /^data:image\/svg\+xml/);
    const svg = decodeURIComponent(uri.split(',')[1]);
    assert.match(svg, /<svg[\s\S]+<\/svg>/);
    assert.ok(svg.length > 300);
    assert.equal(coverSvg(t), uri);                    // deterministic
    seen.add(uri);
  }
  assert.equal(seen.size, TRACKS.length);              // all different
  assert.match(coverSvg({}), /^data:image\/svg\+xml/); // safe with missing data
});

test('trending sorts by plays and respects the limit', () => {
  const t = trending(TRACKS, 3);
  assert.equal(t.length, 3);
  assert.deepEqual(t.map(x => x.plays), [73, 61, 58]);
  assert.equal(TRACKS[0].plays, 52);                   // original not mutated
  assert.equal(trending([], 5).length, 0);
});
