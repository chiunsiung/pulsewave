const test = require('node:test');
const assert = require('node:assert/strict');
const { formatTime, searchTracks, createPlayer, createLikes } = require('../public/player.js');

const T = [
  { id: 'a', title: 'Neon Drift', artist: 'Aria Vale', genre: 'Electronic' },
  { id: 'b', title: 'Slow Orbit', artist: 'Kest', genre: 'Ambient' },
  { id: 'c', title: 'Low Tide', artist: 'Sable', genre: 'Lo-fi' },
];
const ids = p => { const out = [p.current().id]; return out; };

test('formatTime formats and guards bad input', () => {
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(65), '1:05');
  assert.equal(formatTime(600), '10:00');
  for (const bad of [NaN, -5, Infinity, undefined]) assert.equal(formatTime(bad), '0:00');
});

test('searchTracks', () => {
  assert.equal(searchTracks(T, '').length, 3);
  assert.equal(searchTracks(T, '   ').length, 3);
  assert.deepEqual(searchTracks(T, 'NEON').map(t => t.id), ['a']);
  assert.deepEqual(searchTracks(T, 'kest').map(t => t.id), ['b']);
  assert.deepEqual(searchTracks(T, 'lo-fi').map(t => t.id), ['c']);
  assert.deepEqual(searchTracks(T, 'zzz'), []);
  assert.notEqual(searchTracks(T, ''), T);            // returns a copy
});

test('createPlayer validates input', () => {
  assert.throws(() => createPlayer([]));
  assert.throws(() => createPlayer(null));
  assert.throws(() => createPlayer(T).select('nope'));
});

test('next/prev move through the queue', () => {
  const p = createPlayer(T);
  assert.equal(p.select('a').id, 'a');
  assert.equal(p.next().id, 'b');
  assert.equal(p.next().id, 'c');
  assert.equal(p.next().id, 'a');                      // manual next wraps
  assert.equal(p.prev(0).id, 'c');                     // prev wraps backwards
  assert.equal(p.prev(10).id, 'c');                    // >3s restarts same song
});

test('auto-advance respects repeat modes', () => {
  const p = createPlayer(T); p.select('c');
  assert.equal(p.next(true), null);                    // repeat off: stop at end
  assert.equal(p.cycleRepeat(), 'all');
  assert.equal(p.next(true).id, 'a');
  assert.equal(p.cycleRepeat(), 'one');
  assert.equal(p.next(true).id, 'a');                  // repeat one: same song
  assert.equal(p.next(false).id, 'b');                 // manual next still moves on
  assert.equal(p.cycleRepeat(), 'off');
});

test('shuffle keeps current first, plays every song once, and un-shuffles', () => {
  let n = 0; const rng = () => ((n = (n * 7 + 3) % 10) / 10);
  const p = createPlayer(T, rng); p.select('b');
  assert.equal(p.toggleShuffle(), true);
  assert.equal(p.current().id, 'b');
  const seen = [p.current().id];
  for (let i = 0; i < 2; i++) seen.push(p.next(true).id);
  assert.deepEqual([...seen].sort(), ['a', 'b', 'c']);
  assert.equal(p.next(true), null);
  p.select('b'); p.toggleShuffle();                    // back to normal order
  assert.equal(p.current().id, 'b');
  assert.equal(p.next().id, 'c');
});

test('single-track queue is safe', () => {
  const p = createPlayer([T[0]]); p.select('a');
  assert.equal(p.next().id, 'a');
  assert.equal(p.prev(0).id, 'a');
  assert.equal(p.next(true), null);
});

function fakeStore(init) {
  const m = new Map(init ? [['pulsewave:likes', init]] : []);
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), m };
}

test('likes toggle and persist', () => {
  const s = fakeStore();
  const l = createLikes(s);
  assert.equal(l.toggle('a'), true);
  assert.equal(l.has('a'), true);
  assert.equal(l.toggle('a'), false);
  l.toggle('b');
  assert.deepEqual(createLikes(s).all(), ['b']);       // survives reload
});

test('likes survive corrupt or blocked storage', () => {
  assert.deepEqual(createLikes(fakeStore('{not json')).all(), []);
  assert.deepEqual(createLikes(fakeStore('"str"')).all(), []);
  const broken = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  const l = createLikes(broken);
  assert.equal(l.toggle('a'), true);                   // still works in memory
});
