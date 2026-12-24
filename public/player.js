// Pure logic (no browser code) so it can be unit tested in Node.
(function (root) {
  function formatTime(s) {
    if (!Number.isFinite(s) || s < 0) return '0:00';
    return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  }

  function searchTracks(tracks, query) {
    const q = (query || '').trim().toLowerCase();
    if (!q) return tracks.slice();
    return tracks.filter(t => (t.title + ' ' + t.artist + ' ' + t.genre).toLowerCase().includes(q));
  }

  const REPEATS = ['off', 'all', 'one'];

  function createPlayer(tracks, rng = Math.random) {
    if (!Array.isArray(tracks) || !tracks.length) throw new Error('tracks required');
    let order = tracks.map((_, i) => i), pos = 0, shuffle = false, repeat = 'off';

    function rebuild(currentIdx) {
      order = tracks.map((_, i) => i);
      if (!shuffle) { pos = currentIdx; return; }
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      const k = order.indexOf(currentIdx);
      [order[0], order[k]] = [order[k], order[0]];   // current song stays first
      pos = 0;
    }

    const api = {
      get shuffle() { return shuffle; },
      get repeat() { return repeat; },
      current: () => tracks[order[pos]],
      select(id) {
        const i = tracks.findIndex(t => t.id === id);
        if (i < 0) throw new Error('unknown track');
        rebuild(i);
        return api.current();
      },
      // auto = song ended by itself; manual = user pressed Next
      next(auto = false) {
        if (auto && repeat === 'one') return api.current();
        if (pos < order.length - 1) pos++;
        else if (repeat === 'all' || !auto) pos = 0;
        else return null;                            // end of queue: stop
        return api.current();
      },
      prev(currentTime = 0) {
        if (currentTime > 3) return api.current();   // restart song
        pos = pos > 0 ? pos - 1 : order.length - 1;
        return api.current();
      },
      toggleShuffle() { shuffle = !shuffle; rebuild(order[pos]); return shuffle; },
      cycleRepeat() { repeat = REPEATS[(REPEATS.indexOf(repeat) + 1) % REPEATS.length]; return repeat; },
    };
    return api;
  }

  function createLikes(store, key = 'pulsewave:likes') {
    let ids = new Set();
    try { const raw = JSON.parse(store.getItem(key)); if (Array.isArray(raw)) ids = new Set(raw); } catch (e) {}
    const save = () => { try { store.setItem(key, JSON.stringify([...ids])); } catch (e) {} };
    return {
      has: id => ids.has(id),
      all: () => [...ids],
      toggle(id) { ids.has(id) ? ids.delete(id) : ids.add(id); save(); return ids.has(id); },
    };
  }

  const PAL = [['#2b1b4d','#ff7eb6','#ffd1a1'],['#0b2a3a','#2fd1c5','#b8f2e6'],['#3a1c10','#ff8c42','#ffd8a8'],['#101c4a','#6d8dff','#cfd9ff'],
    ['#1d3a2a','#7bd88f','#e6f7c8'],['#3b1230','#e45bd0','#ffd0f4'],['#2a2a2a','#f2c94c','#fff3c4'],['#10303a','#4fb3ff','#d4f0ff']];
  const seeded = seed => { let s = seed * 9301 + 49297; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; };

  // Draws a lofi-style album cover as an SVG data URI, so a song never has an empty image.
  function coverSvg(t) {
    const i = Math.abs(t.cover || 0) % PAL.length, [a, b, c] = PAL[i], r = seeded(i + 1);
    let s = '';
    if (i % 4 === 0) {                                   // moon over a city
      s = `<circle cx="140" cy="64" r="28" fill="${c}"/>`;
      for (let x = 0; x < 200;) {
        const w = 14 + Math.floor(r() * 18), h = 40 + Math.floor(r() * 70);
        s += `<rect x="${x}" y="${200 - h}" width="${w}" height="${h}" fill="${a}" opacity=".92"/>`;
        for (let y = 208 - h; y < 190; y += 14) if (r() > .6) s += `<rect x="${x + 4}" y="${y}" width="4" height="5" fill="${c}"/>`;
        x += w + 2;
      }
    } else if (i % 4 === 1) {                            // sunset hills
      s = `<circle cx="100" cy="105" r="46" fill="${c}"/><path d="M0 150Q50 110 100 145T200 135V200H0Z" fill="${a}"/>` +
          `<path d="M0 178Q60 148 120 174T200 162V200H0Z" fill="#000" opacity=".35"/>`;
    } else if (i % 4 === 2) {                            // rainy window
      for (let k = 0; k < 26; k++) { const x = Math.floor(r() * 200), y = Math.floor(r() * 180); s += `<path d="M${x} ${y}l-6 18" stroke="${c}" stroke-width="2" opacity=".5"/>`; }
      s += `<rect x="40" y="40" width="120" height="120" rx="6" fill="none" stroke="${c}" stroke-width="5"/><path d="M100 40v120M40 100h120" stroke="${c}" stroke-width="3"/>`;
    } else {                                             // leaves
      s = `<circle cx="60" cy="150" r="70" fill="${b}" opacity=".5"/><circle cx="150" cy="70" r="60" fill="${c}" opacity=".4"/>` +
          `<path d="M100 190C100 120 70 100 50 70C90 75 105 110 100 190Z" fill="${c}"/><path d="M100 190C100 130 130 110 150 90C115 95 98 130 100 190Z" fill="${b}"/>`;
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}" stop-opacity=".6"/></linearGradient></defs>` +
      `<rect width="200" height="200" fill="url(#g)"/>${s}</svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  const trending = (tracks, n = 8) => tracks.slice().sort((x, y) => (y.plays || 0) - (x.plays || 0)).slice(0, n);

  const api = { formatTime, searchTracks, createPlayer, createLikes, coverSvg, trending };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Pulsewave = api;
})(typeof window !== 'undefined' ? window : globalThis);
