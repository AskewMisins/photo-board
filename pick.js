// Looking at a photo big, moving it in its frame, and the app's own photo picker.
// The picker only exists in the Android app: a web page never gets to see which photos are on a phone.

/* ── big: swipe, zoom, crop ────────────────────────────── */
// vw is what is open now: {n, i, draw(i), foot(i)} for looking, {p, ...} for moving a photo in its frame.
let vw = null;
function closeTop() {
  if (vw) {
    vw = null;
    $('#view').hidden = true;
    draw();
    return true;
  }
  if (!$('#lib').hidden) {
    $('#lib').hidden = true;
    return true;
  }
  return false;
}
const btn = (t, on, go, main) =>
  el('button', { className: main ? 'btn main' : 'chip' + (on ? ' on' : ''), textContent: t, onclick: go });
// n photos, one at a time. pic(i) gives a picture or a canvas, foot(i) the buttons under it.
function openView(n, i, pic, foot, title) {
  vw = { n, i, pic, foot, title, z: 1, x: 0, y: 0 };
  $('#view').hidden = false;
  turnTo(i);
}
function turnTo(i) {
  Object.assign(vw, { i, z: 1, x: 0, y: 0, node: vw.pic(i) });
  $('#va').replaceChildren(vw.node);
  viewFoot();
  shift();
}
function viewFoot() {
  $('#vt').textContent = vw.title ? vw.title(vw.i) : `${vw.i + 1} of ${vw.n}`;
  $('#vb').replaceChildren(...vw.foot(vw.i));
}
const shift = () => (vw.node.style.transform = `translate(${vw.x}px,${vw.y}px) scale(${vw.z})`);
// A photo that is already on the board, with its covers on.
function showPhoto(i) {
  openView(
    P.length,
    i,
    (i) => {
      const p = P[i],
        k = Math.min(1, 1600 / Math.max(p.w, p.h)),
        c = cv(p.w * k, p.h * k);
      drawPhoto(c.getContext('2d'), p, { x: 0, y: 0, w: p.w, h: p.h }, 0, 0, c.width, c.height);
      return c;
    },
    (i) => [
      btn('Faces', 0, () => {
        cur = P[i];
        face = null;
        tab = 'faces';
        closeTop();
      }),
      ...(L.mode === 'photos' ? [] : [btn('Move in frame', 0, () => cropPhoto(P[i]))]),
      btn('Take out', 0, () => {
        const id = P[i].id;
        P.splice(i, 1);
        items.delete(id);
        layout();
        if (!P.length) return closeTop();
        vw.n = P.length;
        turnTo(Math.min(i, P.length - 1));
      }),
    ],
  );
}
// The frame stands still, the photo moves under it.
function cropPhoto(p) {
  vw = { p };
  const c = el('canvas');
  $('#view').hidden = false;
  $('#vt').textContent = 'Move the photo in its frame';
  $('#va').replaceChildren(c);
  vw.c = c;
  vw.old = p.crop;
  cropFoot();
  cropDraw();
}
function cropFoot() {
  const p = vw.p,
    set = (f) => () => {
      f();
      cropFoot();
      cropDraw();
    };
  $('#vb').replaceChildren(
    btn('Whole photo', whole(p), set(() => ((p.whole = !whole(p)), delete p.crop))),
    btn('Put back', 0, set(() => (delete p.crop, delete p.whole))),
    btn('Done', 0, () => closeTop(), true),
  );
}
function cropDraw() {
  const { p, c } = vw,
    b = $('#va').getBoundingClientRect(),
    d = Math.min(2, devicePixelRatio || 1),
    f = form(p, 500),
    a = f.pw / f.ph,
    w = Math.min(b.width * 0.86, b.height * 0.84 * a),
    h = w / a,
    X = (b.width - w) / 2,
    Y = (b.height - h) / 2,
    s = cropTo(p, a),
    k = w / s.w;
  Object.assign(vw, { a, w, h, X: X + b.left, Y: Y + b.top, k, s });
  c.style.width = b.width + 'px';
  c.style.height = b.height + 'px';
  c.width = b.width * d;
  c.height = b.height * d;
  const x = c.getContext('2d');
  x.scale(d, d);
  drawPhoto(x, p, { x: 0, y: 0, w: p.w, h: p.h }, X - s.x * k, Y - s.y * k, p.w * k, p.h * k);
  x.fillStyle = '#000b';
  x.beginPath();
  x.rect(0, 0, b.width, b.height);
  x.rect(X, Y, w, h);
  x.fill('evenodd');
  x.strokeStyle = '#fff';
  x.lineWidth = 2;
  x.strokeRect(X, Y, w, h);
  x.lineWidth = 1;
  x.strokeStyle = '#ffffff55';
  for (const t of [1 / 3, 2 / 3]) {
    x.strokeRect(X + w * t, Y, 0, h);
    x.strokeRect(X, Y + h * t, w, 0);
  }
}
{
  const a = $('#va'),
    at = new Map();
  let g = null,
    tapAt = 0,
    due = 0;
  const begin = () =>
    (g = at.size && vw ? { ...hand2(at), v: { ...vw }, moved: g?.moved && at.size, many: at.size > 1 } : null);
  a.addEventListener('pointerdown', (e) => {
    if (!vw || at.size > 1) return;
    a.setPointerCapture(e.pointerId);
    at.set(e.pointerId, [e.clientX, e.clientY]);
    begin();
  });
  a.addEventListener('pointermove', (e) => {
    if (!at.has(e.pointerId) || !g || !vw) return;
    at.set(e.pointerId, [e.clientX, e.clientY]);
    const n = hand2(at),
      o = g.v,
      by = g.d && n.d ? n.d / g.d : 1;
    if (Math.hypot(n.x - g.x, n.y - g.y) > 8 || by !== 1) g.moved = 1;
    if (vw.p) {
      const p = vw.p,
        base = cropTo({ ...p, crop: null }, o.a, true),
        z = clamp(((base.w / o.s.w) * by), 1, 6),
        k = o.w / (base.w / z), // what lies under the fingers stays under them
        sx = o.s.x + (g.x - o.X) / o.k - (n.x - o.X) / k,
        sy = o.s.y + (g.y - o.Y) / o.k - (n.y - o.Y) / k;
      p.crop = { z, x: (sx + base.w / z / 2) / p.w, y: (sy + base.h / z / 2) / p.h };
      const s = cropTo(p, o.a);
      p.crop.x = (s.x + s.w / 2) / p.w;
      p.crop.y = (s.y + s.h / 2) / p.h;
      due ||= requestAnimationFrame(() => {
        due = 0;
        if (vw?.p) cropDraw();
      });
      return;
    }
    const b = a.getBoundingClientRect(),
      cx = b.left + b.width / 2,
      cy = b.top + b.height / 2;
    vw.z = clamp(o.z * by, 1, 6);
    const q = vw.z / o.z;
    vw.x = n.x - cx - (g.x - cx - o.x) * q;
    vw.y = n.y - cy - (g.y - cy - o.y) * q;
    if (vw.z === 1) vw.y = 0;
    shift();
  });
  const up = (e) => {
    if (!at.delete(e.pointerId) || !vw) return;
    if (vw.p || at.size) return begin();
    const was = g;
    g = null;
    if (!was) return;
    if (!was.moved) {
      if (Date.now() - tapAt < 320) {
        const on = vw.z > 1;
        Object.assign(vw, { z: on ? 1 : 2.6, x: 0, y: 0 });
        tapAt = 0;
      } else tapAt = Date.now();
    } else if (vw.z <= 1.02) {
      const to = vw.i + (vw.x < -60 ? 1 : vw.x > 60 ? -1 : 0);
      if (!was.many && to !== vw.i && to >= 0 && to < vw.n) return turnTo(to);
      Object.assign(vw, { z: 1, x: 0, y: 0 });
    }
    shift();
  };
  a.addEventListener('pointerup', up);
  a.addEventListener('pointercancel', up);
  $('#vx').onclick = () => closeTop();
}

/* ── the photos on the phone ───────────────────────────── */
// The app gives a list of [number, day, album]; pictures come one by one as they scroll into view.
const lib = { all: [], show: [], names: [], on: [], album: -1, state: '' };
function openLibrary() {
  step('pick');
  $('#lib').hidden = false;
  lib.on = [];
  if (!lib.all.length) $('#lm').replaceChildren(el('p', { className: 'empty dim', textContent: 'Opening…' }));
  libraryFoot();
  Phone.library();
}
// Called by the app. state: all, some (you chose a few), none (not asked yet), no (Android won't ask again).
function libraryIs(d) {
  Object.assign(lib, { state: d.state, names: d.names || [], all: d.photos || [] });
  if (lib.album >= lib.names.length) lib.album = -1;
  if (d.state === 'none' || d.state === 'no') return libraryAsk(d.state === 'no');
  libraryShow();
}
function libraryAsk(no) {
  $('#ls').replaceChildren();
  $('#lb').replaceChildren();
  $('#lm').replaceChildren(
    el(
      'div',
      { className: 'empty' },
      el('h2', { textContent: 'See your own photos here?' }),
      el('p', {
        className: 'dim',
        textContent:
          'Then you can hold a photo to see it big, compare and pick by month. Android asks you once. This app has no internet permission, so it can’t send a photo anywhere.',
      }),
      el(
        'div',
        { className: 'acts' },
        btn(no ? 'Open the settings' : 'Show my photos', 0, () => (no ? Phone.settings() : Phone.allow()), true),
        el('button', {
          className: 'btn',
          textContent: 'Use Android’s picker',
          onclick: () => {
            closeTop();
            Phone.pick();
          },
        }),
      ),
    ),
  );
}
const libMonth = (t) => {
  const d = new Date(t);
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};
let watch_ = null;
function libraryShow() {
  const own = lib.names.indexOf('Photo board');
  lib.show = lib.all.filter((q) => (lib.album < 0 ? q[2] !== own : q[2] === lib.album));
  const sel = el('select', { className: 'chip', title: 'Album' }, new Option('All photos', -1));
  lib.names.forEach((n, i) => sel.append(new Option(n, i, false, i === lib.album)));
  sel.onchange = () => {
    lib.album = +sel.value;
    libraryShow();
  };
  const G = [];
  lib.show.forEach((q, i) => {
    const m = libMonth(q[1]);
    if (G.at(-1)?.m !== m) G.push({ m, from: i, n: 0 });
    G.at(-1).n++;
  });
  lib.months = G;
  $('#ls').replaceChildren(
    sel,
    ...(lib.state === 'some' ? [btn('Choose which ones', 0, () => Phone.allow())] : []),
    ...G.map((g) => {
      g.chip = btn(g.m.replace(/^(...)\S*/, '$1'), 0, () => {
        g.box.scrollIntoView({ block: 'start' });
      });
      return g.chip;
    }),
  );
  const M = $('#lm'),
    cell = (M.clientWidth - 8 - 9) / 4;
  watch_?.disconnect();
  watch_ = new IntersectionObserver(
    (E) => {
      for (const e of E) {
        const g = e.target.g;
        if (e.isIntersecting && !g.full) {
          g.full = 1;
          g.grid.replaceChildren(...Array.from({ length: g.n }, (_, k) => libTile(g.from + k)));
        } else if (!e.isIntersecting && g.full) {
          g.full = 0;
          g.grid.replaceChildren();
        }
      }
    },
    { root: M, rootMargin: '900px 0px' },
  );
  M.replaceChildren(
    ...G.map((g) => {
      g.grid = el('div', { className: 'lg' });
      const rows = Math.ceil(g.n / 4);
      g.grid.style.height = rows * cell + (rows - 1) * 3 + 'px';
      g.box = el('div', { className: 'mo' }, el('h3', {}, g.m), g.grid);
      g.box.g = g;
      return g.box;
    }),
    ...(G.length ? [] : [el('p', { className: 'empty dim', textContent: 'No photos here.' })]),
  );
  M.scrollTop = 0;
  G.forEach((g) => watch_.observe(g.box));
  libraryFoot();
}
function libTile(i) {
  const id = lib.show[i][0],
    b = el('button', { className: 'lt' }, el('img', { src: '/thumb/' + id, loading: 'lazy', alt: '' }), el('b'));
  b.i = i;
  libMark(b);
  return b;
}
function libMark(b) {
  const id = lib.show[b.i][0],
    k = lib.on.indexOf(id);
  b.classList.toggle('on', k >= 0);
  b.classList.toggle('in', P.some((p) => p.lib === id));
  b.children[1].textContent = k >= 0 ? k + 1 : '';
}
function libPick(id) {
  const k = lib.on.indexOf(id);
  if (k >= 0) lib.on.splice(k, 1);
  else if (P.length + lib.on.length >= MAX) return alert(MAX + ' photos is the most at a time.');
  else lib.on.push(id);
  document.querySelectorAll('.lt').forEach(libMark);
  libraryFoot();
}
function libraryFoot() {
  const n = lib.on.length,
    has = new Set(lib.on);
  (lib.months || []).forEach((g) => {
    let k = 0;
    if (n) for (let i = g.from; i < g.from + g.n; i++) if (has.has(lib.show[i]?.[0])) k++;
    g.chip.textContent = g.m.replace(/^(...)\S*/, '$1') + (k ? ` · ${k}` : '');
    g.chip.classList.toggle('on', k > 0);
  });
  const add = btn(n ? `Add ${n}` : 'Tap to pick, hold to see it big', 0, libraryTake, true);
  add.disabled = !n;
  $('#lb').replaceChildren(add, ...(n ? [btn('Clear', 0, () => ((lib.on = []), libPickNone()))] : []));
}
const libPickNone = () => {
  document.querySelectorAll('.lt').forEach(libMark);
  libraryFoot();
};
function libraryTake() {
  const l = lib.on;
  lib.on = [];
  $('#lib').hidden = true;
  Phone.take(l.join());
}
// Big, with a swipe to the next one: for ten nearly the same photos.
function libBig(i) {
  openView(
    lib.show.length,
    i,
    (i) => el('img', { src: '/big/' + lib.show[i][0], alt: '', draggable: false }),
    (i) => {
      const id = lib.show[i][0],
        on = lib.on.includes(id);
      return [
        btn(on ? 'Picked. Take it off' : 'Pick this one', 0, () => {
          libPick(id);
          viewFoot();
        }, !on),
        el('span', { className: 'dim', textContent: lib.on.length ? `${lib.on.length} picked` : '' }),
      ];
    },
    (i) => new Date(lib.show[i][1]).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
  );
}
{
  const m = $('#lm');
  let t = 0,
    held = 0,
    from = null;
  const stop = () => clearTimeout(t);
  m.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.lt');
    held = 0;
    from = [e.clientX, e.clientY];
    stop();
    if (b)
      t = setTimeout(() => {
        held = 1;
        navigator.vibrate?.(20);
        libBig(b.i);
      }, 330);
  });
  m.addEventListener('pointermove', (e) => {
    if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 10) stop();
  });
  for (const n of ['pointerup', 'pointercancel', 'scroll']) m.addEventListener(n, stop, true);
  m.addEventListener('contextmenu', (e) => e.preventDefault());
  m.addEventListener('click', (e) => {
    const b = e.target.closest('.lt');
    if (b && !held) libPick(lib.show[b.i][0]);
    held = 0;
  });
  $('#lx').onclick = () => closeTop();
}
// The day a photo was taken, and which one it was in the picker. For photos that come through the app.
function about(n) {
  const [d, id] = (window.Phone?.about?.(n) || '').split(',');
  return { date: +d || 0, lib: +id || undefined };
}
