// Song catalog. All tracks are original lofi made with tools/make_lofi.py (free to use).
(function (root) {
  const TRACKS = [
    ['Rainy Window', 'Mellow Harbor', 'chill', 52], ['Late Night Ramen', 'Koji Ren', 'night', 47],
    ['Paper Lanterns', 'Nori Lane', 'chill', 61], ['Neon Cafe', 'Static Tea', 'focus', 38],
    ['Sunday Dust', 'Dusty Pines', 'chill', 29], ['Cassette Dreams', 'Hana Moon', 'night', 73],
    ['Slow Bus Home', 'Mellow Harbor', 'focus', 44], ['Moonlit Desk', 'Koji Ren', 'focus', 58],
  ].map((t, i) => ({ id: 't' + (i + 1), title: t[0], artist: t[1], genre: 'Lofi', mood: t[2], plays: t[3],
    cover: i, src: 'audio/lofi-0' + (i + 1) + '.mp3' }));
  [['Blue Corner', 'jazz'], ['Still Breath', 'meditation'], ['Soft Horizon', 'relax'], ['Gentle Rain', 'rain']]
    .forEach(([title, m], i) => TRACKS.push({ id: 't' + (9 + i), title, artist: 'Pulsewave Studio', genre: m, mood: m, plays: 20 + i, cover: i + 2, src: 'audio/' + m + '.wav' }));
  if (typeof module !== 'undefined' && module.exports) module.exports = TRACKS; else root.TRACKS = TRACKS;
})(typeof window !== 'undefined' ? window : globalThis);
