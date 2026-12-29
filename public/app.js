(function () {
  const { createPlayer, searchTracks, createLikes, formatTime, coverSvg, trending } = window.Pulsewave;
  const TRACKS = window.TRACKS;
  const P = {
    play: 'M8 5v14l11-7z', pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
    next: 'M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z', prev: 'M6 6h2v12H6zM9.5 12l8.5 6V6z',
    shuffle: 'M10.6 9.2L5.4 4 4 5.4l5.2 5.2 1.4-1.4zM14.5 4l2 2L4 18.6 5.4 20 18 7.5l2 2V4h-5.5zm.3 9.4l-1.4 1.4 3.1 3.1-2 2H20v-5.5l-2 2-3.2-3z',
    repeat: 'M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z',
    heart: 'M16.5 3c-1.7 0-3.4.8-4.5 2.1C10.9 3.8 9.2 3 7.5 3 4.4 3 2 5.4 2 8.5c0 3.8 3.4 6.9 8.6 11.5L12 21.4l1.4-1.3C18.6 15.4 22 12.3 22 8.5 22 5.4 19.6 3 16.5 3zm-4.4 15.6l-.1.1-.1-.1C7.1 14.2 4 11.4 4 8.5 4 6.5 5.5 5 7.5 5c1.5 0 3 1 3.6 2.4h1.9C13.5 6 15 5 16.5 5c2 0 3.5 1.5 3.5 3.5 0 2.9-3.1 5.7-7.9 10.1z',
    heartfill: 'M12 21.4l-1.4-1.3C5.4 15.4 2 12.3 2 8.5 2 5.4 4.4 3 7.5 3c1.7 0 3.4.8 4.5 2.1C13.1 3.8 14.8 3 16.5 3 19.6 3 22 5.4 22 8.5c0 3.8-3.4 6.9-8.6 11.5L12 21.4z',
    home: 'M12 3L2 12h3v8h6v-6h2v6h6v-8h3L12 3z',
    search: 'M15.5 14h-.8l-.3-.3A6.5 6.5 0 1 0 14 15.5l.3.3v.8l5 5 1.5-1.5-5-5zm-6 0C7 14 5 12 5 9.5S7 5 9.5 5 14 7 14 9.5 12 14 9.5 14z',
    volume: 'M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 8v8c1.5-.7 2.5-2.2 2.5-4z',
    library: 'M4 4h2v16H4zM8 4h2v16H8zM12.5 5.3l1.9-.7L20 19.5l-1.9.7z',
  };
  const ic = (n, s = 20) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="currentColor" aria-hidden="true"><path d="${P[n]}"/></svg>`;
  document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = ic(el.dataset.icon, +el.dataset.size || 20); });

  TRACKS.forEach(t => { t.img = coverSvg(t); });                // every song gets cover art
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const audio = new Audio(); audio.volume = 0.8;
  const likes = createLikes(window.localStorage);
  let view = 'home', mood = 'all', query = '', player = null, current = null;
  const flags = { shuffle: false, repeat: 0 };
  const scene = window.createScene();

  // background: trending covers, shown at 10% opacity (= 90% transparent, see --bg-opacity in styles.css)
  $('bg').innerHTML = Array.from({ length: 42 }, (_, i) => `<img alt="" src="${TRACKS[(i * 3) % TRACKS.length].img}">`).join('');
  $('sideList').innerHTML = TRACKS.map(t => `<button data-play="${t.id}" aria-label="Play ${esc(t.title)}"><img alt="" src="${t.img}"></button>`).join('');

  function visible() {
    let l = searchTracks(TRACKS, query);
    if (mood !== 'all') l = l.filter(t => t.mood === mood);
    return view === 'liked' ? l.filter(t => likes.has(t.id)) : l;
  }
  const card = (t, rank) => `<button class="card${current && current.id === t.id ? ' playing' : ''}" data-play="${t.id}">
    <img alt="Cover of ${esc(t.title)}" src="${t.img}">${rank ? `<span class="rank">#${rank}</span>` : ''}
    <span class="go">${ic('play', 22)}</span><strong>${esc(t.title)}</strong><em>${esc(t.artist)}</em></button>`;
  const shelf = (title, list, ranked) => `<section class="shelf"><h2>${title}</h2><div class="row">${list.map((t, i) => card(t, ranked ? i + 1 : 0)).join('')}</div></section>`;

  function render() {
    const l = visible(); let h = '';
    if (!l.length) {
      h = `<p class="empty">${view === 'liked' && !query ? 'No liked songs yet. Press the heart on a song to save it here.' : 'No songs match. Try another word or pick All.'}</p>`;
    } else if (view === 'liked' || query) {
      h = `<h2>${view === 'liked' ? 'Liked songs' : 'Results'}</h2><div class="grid">${l.map(t => card(t)).join('')}</div>`;
    } else {
      const names = { chill: 'Chill', focus: 'Focus', night: 'Night', jazz: 'Jazz', meditation: 'Meditation', relax: 'Relax', rain: 'Rain sounds' };
      h = mood !== 'all' ? `<h2>${names[mood]}</h2><div class="grid">${l.map(t => card(t)).join('')}</div>`
        : shelf('Trending', trending(l, 8), true) + Object.keys(names).map(m => shelf(names[m], l.filter(t => t.mood === m))).join('');
    }
    $('content').innerHTML = h;
  }
  function setView(v) { view = v; $('likedBtn').classList.toggle('on', v === 'liked'); render(); }

  function setCurrent(t) {
    if (!t) { audio.pause(); return syncBar(); }
    current = t; audio.src = t.src; audio.play().catch(() => {});
    syncBar(); render();
  }
  function syncBar() {
    $('title').textContent = current ? current.title : 'Nothing playing';
    $('artist').textContent = current ? current.artist : 'Pick a song to start';
    const c = $('cover'); current ? c.src = current.img : c.removeAttribute('src'); c.style.visibility = current ? 'visible' : 'hidden';
    const playing = !audio.paused;
    scene.update(current, playing);
    $('toggle').innerHTML = ic(playing ? 'pause' : 'play', 22); $('toggle').setAttribute('aria-label', playing ? 'Pause' : 'Play');
    $('shuffle').setAttribute('aria-pressed', flags.shuffle);
    const mode = ['off', 'all', 'one'][flags.repeat]; $('repeat').dataset.mode = mode; $('repeat').setAttribute('aria-label', 'Repeat: ' + mode);
    const liked = current && likes.has(current.id);
    $('barLike').innerHTML = ic(liked ? 'heartfill' : 'heart'); $('barLike').classList.toggle('on', !!liked);
    $('barLike').style.visibility = current ? 'visible' : 'hidden';
  }
  function play(id) {
    let list = visible(); if (!list.some(t => t.id === id)) list = TRACKS;   // e.g. sidebar covers
    player = createPlayer(list);                                            // queue = songs on screen
    if (flags.shuffle) player.toggleShuffle();
    for (let i = 0; i < flags.repeat; i++) player.cycleRepeat();
    setCurrent(player.select(id));
    scene.open();
  }

  $('content').addEventListener('click', e => { const p = e.target.closest('[data-play]'); if (p) current && current.id === p.dataset.play && !audio.paused ? scene.open() : play(p.dataset.play); });
  $('sideList').addEventListener('click', e => { const p = e.target.closest('[data-play]'); if (p) play(p.dataset.play); });
  $('likedBtn').onclick = () => setView(view === 'liked' ? 'home' : 'liked');
  $('home').onclick = () => { query = ''; $('q').value = ''; mood = 'all'; document.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c.dataset.mood === 'all')); setView('home'); };
  $('chips').addEventListener('click', e => {
    const c = e.target.closest('.chip'); if (!c) return;
    mood = c.dataset.mood; document.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === c)); render();
  });
  $('q').addEventListener('input', e => { query = e.target.value; render(); });
  $('barLike').onclick = () => { if (current) { likes.toggle(current.id); syncBar(); render(); } };
  const toggle = () => { if (!current) return play(visible()[0] ? visible()[0].id : TRACKS[0].id); audio.paused ? audio.play().catch(() => {}) : audio.pause(); };
  $('toggle').onclick = toggle;
  $('next').onclick = () => player && setCurrent(player.next());
  $('prev').onclick = () => player && setCurrent(player.prev(audio.currentTime));
  $('shuffle').onclick = () => { flags.shuffle = !flags.shuffle; if (player) player.toggleShuffle(); syncBar(); };
  $('repeat').onclick = () => { flags.repeat = (flags.repeat + 1) % 3; if (player) player.cycleRepeat(); syncBar(); };
  $('vol').oninput = e => { audio.volume = e.target.value / 100; };
  $('seek').oninput = e => { if (audio.duration) audio.currentTime = (e.target.value / 1000) * audio.duration; };
  audio.addEventListener('timeupdate', () => { $('cur').textContent = formatTime(audio.currentTime); if (audio.duration) $('seek').value = (audio.currentTime / audio.duration) * 1000; });
  audio.addEventListener('loadedmetadata', () => { $('dur').textContent = formatTime(audio.duration); });
  audio.addEventListener('play', syncBar); audio.addEventListener('pause', syncBar);
  audio.addEventListener('ended', () => player && setCurrent(player.next(true)));
  document.addEventListener('keydown', e => { if (e.code === 'Space' && !/INPUT|BUTTON/.test(e.target.tagName)) { e.preventDefault(); toggle(); } });
  $('cover').onclick = document.querySelector('.meta').onclick = () => current && scene.open();
  $('logout').onclick = async () => { audio.pause(); await fetch('/api/logout', { method: 'POST' }); location.href = '/login.html'; };
  render(); syncBar();
})();
