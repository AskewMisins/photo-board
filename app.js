// Photos, faces and covers. board.js comes after this file and uses the same names.
//
// Short names used everywhere:
//   P      the photos, in order        cur    the photo that is open under "Faces"
//   L      the look of the board       face   the face that was tapped last
//   items  where each photo lies on the board (place, width, tilt)
//   SW     width of one slide in pixels
//   cover  the sticker or blur for all photos. A photo can have its own (p.kind), and so can one face (f.kind).
//          The nearest one counts: first the face, then the photo, then all.
//
// Every photo is drawn by drawPhoto(), on screen and in the saved file. That is what keeps faces covered.

const $ = (s) => document.querySelector(s),
  el = (t, p = {}, ...c) => {
    const e = Object.assign(document.createElement(t), p);
    e.append(...c);
    return e;
  };
const cv = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
};
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  SW = 1080;
const rnd = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const keep = {
  get(k, d) {
    try {
      return JSON.parse(localStorage.getItem('photoboard.' + k)) ?? d;
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem('photoboard.' + k, JSON.stringify(v));
    } catch {
      alert('The phone has no room to remember this.');
    }
  },
};

const P = []; // the photos: {id, c (canvas), w, h, faces, state}
let ids = 0,
  cur = null,
  face = null,
  scope = 'all', // what the stickers change while no face is chosen: 'photo' or 'all'
  own = null;
const cover = { kind: '🐻', blur: 10, ...keep.get('cover', {}) };
const LOOK = {
  mode: 'board',
  plan: 'rows', // rows, drop (overlapping) or year (a slide for each month)
  bg: 'white',
  color: '#d9e4ee',
  frame: 'polaroid',
  dens: 1.5,
  tilt: 1,
  shape: 1350,
  seed: 1,
  title: '',
};
let L = { ...LOOK, ...keep.get('look', {}), title: '' },
  items = new Map(),
  slides = 1,
  labels = [], // the months on the board
  sel = null;
const MAX = 60;

/* ── faces ─────────────────────────────────────────────── */
const crew = [],
  todo = [],
  where = {};
function worker() {
  const w = new Worker(URL.createObjectURL(new Blob([$('#engine').textContent])));
  const b = (s) => Uint8Array.from(atob($(s).textContent.trim()), (c) => c.charCodeAt(0)).buffer;
  w.postMessage({ wasm: b('#wasm'), weights: b('#weights') });
  w.onmessage = ({ data: d }) => {
    const p = where[d.id];
    if (d.ready) {
      w.free = 1;
      return pump();
    }
    if (!p) {
      if (!d.c) {
        w.free = 1;
        pump();
      }
      return;
    }
    if (d.c) {
      p.c = d.c;
      p.s = d.s;
      p.w = d.c.width;
      p.h = d.c.height;
      p.state = 'wait';
      p.date ||= d.date || p.file?.lastModified || 0; // only to sort by month, never saved
    } else {
      w.free = 1;
      if (d.bad) step(p.again ? 'gone' : 'bad', NaN, tidy(d.bad));
      if (d.failed) step('seek', NaN, tidy(d.failed));
      if (d.bad && !p.again) {
        p.again = 1;
        slow = 1;
        delete where[d.id];
        todo.push(p);
        return pump();
      } // probably too little memory: once more, one at a time
      if (d.bad) {
        gone.push(p.name);
        P.splice(P.indexOf(p), 1);
      } else {
        p.faces = [
          ...(d.hits || []).map(([x, y, w, h]) => ({
            x: x + w / 2,
            y: y + h * 0.47,
            r: Math.max(w, h) * 0.74,
            on: true,
            kind: null,
          })),
          ...p.faces,
        ];
        p.state = d.failed ? 'failed' : 'done';
      }
      p.file = null;
      delete where[d.id];
      pump();
    }
    if (!todo.length && !Object.keys(where).length) {
      if (began) step('ready', (Date.now() - began) / 1000);
      began = 0;
      if (tab !== 'look' || !items.size) layout();
      if (gone.length) {
        const g = gone.splice(0).join(', ');
        setTimeout(
          () =>
            alert(
              'Could not open: ' +
                g +
                (window.Phone ? '' : '\n\nThis can happen with HEIC photos and videos.'),
            ),
          60,
        );
      }
    }
    draw();
  };
  w.onerror = (e) => {
    oops(e.message);
    w.free = 0;
    const i = crew.indexOf(w);
    if (i >= 0) crew.splice(i, 1);
    if (!crew.length) {
      for (const k in where) {
        gone.push(where[k].name);
        P.splice(P.indexOf(where[k]), 1);
        delete where[k];
      }
      todo.length = 0;
      alert('This browser is too old for Photo board: ' + e.message);
      draw();
    }
  };
  return w;
}
const gone = [];
let slow = 0,
  began = 0; // when the photos were added, for the report
function pump() {
  for (const w of crew)
    if (w.free && todo.length && !(slow && Object.keys(where).length)) {
      w.free = 0;
      const p = todo.shift();
      where[p.id] = p;
      hand(w, p);
    }
  if (!todo.length && !Object.keys(where).length) slow = 0;
}
async function hand(w, p) {
  let file = p.file;
  if (p.src)
    try {
      const r = await fetch(p.src);
      file = r.ok ? await r.blob() : null;
    } catch {
      file = null;
    }
  w.postMessage({ id: p.id, file, side: P.length > 40 ? 1200 : P.length > 25 ? 1500 : 1920 });
}
const kindOf = (p, f) => f?.kind || p.kind || cover.kind,
  blurOf = (p, f) => f?.blur || p.blur || cover.blur;
// The blur really throws the face away: it is made from a few big dots, and what lies between them is gone from the file.
function patch(p, f) {
  const strength = blurOf(p, f),
    key = [f.x, f.y, f.r, strength].map(Math.round).join();
  if (f.pk === key) return f.patch;
  const R = f.r * 1.5,
    n = Math.max(6, Math.round(2.2 * strength)),
    a = cv(256, 256),
    x = a.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high';
  let from = p.c,
    X = f.x - R,
    Y = f.y - R,
    D = 2 * R;
  x.drawImage(from, X, Y, D, D, 0, 0, 256, 256);
  const s = x.getImageData(0, 0, 256, 256).data,
    small = cv(n, n),
    sx = small.getContext('2d'),
    im = sx.createImageData(n, n),
    r = rnd((Math.random() * 1e9) | 0),
    k = 256 / n;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      let q = [0, 0, 0],
        m = 0;
      for (let v = (j * k) | 0; v < (j + 1) * k && v < 256; v++)
        for (let u = (i * k) | 0; u < (i + 1) * k && u < 256; u++) {
          const o = (v * 256 + u) * 4;
          if (s[o + 3] < 250) continue;
          q[0] += s[o];
          q[1] += s[o + 1];
          q[2] += s[o + 2];
          m++;
        }
      const o = (j * n + i) * 4;
      for (let c = 0; c < 3; c++) im.data[o + c] = m ? Math.round(q[c] / m / 6) * 6 + (r() - 0.5) * 8 : 0;
      im.data[o + 3] = m ? 255 : 0;
    }
  for (let g = 0; g < n; g++) {
    const d = im.data.slice();
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const o = (j * n + i) * 4;
        if (d[o + 3]) continue;
        for (const [u, v] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const t = ((j + v) * n + i + u) * 4;
          if (i + u >= 0 && i + u < n && j + v >= 0 && j + v < n && d[t + 3]) {
            im.data.set(d.subarray(t, t + 4), o);
            break;
          }
        }
      }
  } // past the edge of the photo
  sx.putImageData(im, 0, 0);
  const o = cv(256, 256),
    y = o.getContext('2d');
  y.imageSmoothingQuality = 'high';
  y.filter = `blur(${(k * 0.55).toFixed(1)}px)`;
  y.drawImage(small, -k, -k, 256 + 2 * k, 256 + 2 * k);
  y.filter = 'none';
  y.globalCompositeOperation = 'destination-over';
  y.drawImage(small, 0, 0, 256, 256);
  y.globalCompositeOperation = 'destination-in';
  const g = y.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, '#000');
  g.addColorStop(0.74, '#000');
  g.addColorStop(0.86, '#0009');
  g.addColorStop(1, '#0000');
  y.fillStyle = g;
  y.fillRect(0, 0, 256, 256);
  f.pk = key;
  return (f.patch = o);
}
function drawCover(x, p, f) {
  if (!f.on) return;
  const k = kindOf(p, f),
    r = f.r;
  if (k === 'blur') return void x.drawImage(patch(p, f), f.x - r * 1.5, f.y - r * 1.5, r * 3, r * 3);
  x.save();
  x.shadowColor = '#0006';
  x.shadowBlur = r * 0.12;
  x.shadowOffsetY = r * 0.03;
  x.fillStyle = '#fff';
  x.beginPath();
  x.arc(f.x, f.y, r, 0, 7);
  x.fill();
  x.restore(); // a solid disc first: nothing shines through
  if (k === 'own' && own) {
    x.save();
    x.beginPath();
    x.arc(f.x, f.y, r * 0.93, 0, 7);
    x.clip();
    x.translate(f.x, f.y);
    x.rotate(f.a || 0);
    x.drawImage(own, -r * 0.93, -r * 0.93, r * 1.86, r * 1.86);
    x.restore();
    return;
  }
  x.save();
  x.translate(f.x, f.y);
  x.rotate(f.a || 0);
  x.scale(r / 100, r / 100);
  x.font = '128px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'alphabetic';
  x.fillStyle = '#000';
  const e = k === 'own' ? '🙂' : k,
    m = x.measureText(e);
  x.fillText(e, 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  x.restore();
}
// Every place that shows or saves a photo goes through here, so a covered face is covered everywhere.
function drawPhoto(x, p, s, dx, dy, dw, dh, without) {
  x.save();
  x.beginPath();
  x.rect(dx, dy, dw, dh);
  x.clip();
  x.translate(dx, dy);
  x.scale(dw / s.w, dh / s.h);
  x.translate(-s.x, -s.y);
  x.imageSmoothingQuality = 'high';
  x.drawImage(dw / s.w <= p.s.width / p.w ? p.s : p.c, 0, 0, p.w, p.h);
  for (const f of p.faces) if (f !== without) drawCover(x, p, f);
  x.restore();
}
// The box around all heads, hair included.
function heads(p) {
  const F = p.faces;
  if (!F.length) return null;
  const x = Math.max(0, Math.min(...F.map((f) => f.x - f.r * 1.1))),
    y = Math.max(0, Math.min(...F.map((f) => f.y - f.r * 1.45)));
  return {
    x,
    y,
    w: Math.min(p.w, Math.max(...F.map((f) => f.x + f.r * 1.1))) - x,
    h: Math.min(p.h, Math.max(...F.map((f) => f.y + f.r * 1.15))) - y,
  };
}
// The part of a photo that is shown in a frame of shape a (width / height). By itself it goes around the heads and
// never cuts one off if they fit. p.crop is what you chose yourself: the middle (0 to 1) and how far zoomed in.
function cropTo(p, a, auto) {
  let w = p.w,
    h = p.h;
  if (w / h > a) w = h * a;
  else h = w / a;
  const c = !auto && p.crop;
  if (c) {
    w /= c.z;
    h /= c.z;
    return { x: clamp(c.x * p.w - w / 2, 0, p.w - w), y: clamp(c.y * p.h - h / 2, 0, p.h - h), w, h };
  }
  const b = heads(p);
  let x = (p.w - w) / 2,
    y = (p.h - h) * 0.4;
  if (b) {
    x = b.x + b.w / 2 - w / 2;
    y = b.y + b.h / 2 + h * 0.06 - h / 2;
    if (b.w <= w) x = clamp(x, b.x + b.w - w, b.x);
    if (b.h <= h) y = clamp(y, b.y + b.h - h, b.y);
    else y = b.y;
  }
  return { x: clamp(x, 0, p.w - w), y: clamp(y, 0, p.h - h), w, h };
}
// Do all heads fit in a frame of this shape? If not, the frame takes the shape of the photo.
function headsFit(p, a) {
  const b = heads(p),
    c = cropTo(p, a, true);
  return !b || (b.w <= c.w * 1.02 && b.h <= c.h * 1.02);
}

/* ── photos ────────────────────────────────────────────── */
function add(files) {
  const was = P.length;
  for (const f of files) {
    if (P.length >= MAX) {
      alert(MAX + ' photos is the most at a time.');
      break;
    }
    const p = {
      id: ++ids,
      file: f.src ? null : f,
      src: f.src,
      date: f.date || 0,
      lib: f.lib,
      name: f.name || 'one photo',
      faces: [],
      state: 'open',
      text: '',
    };
    P.push(p);
    todo.push(p);
  }
  step('add', P.length - was);
  began ||= Date.now();
  alive(true);
  while (crew.length < Math.min(2, navigator.hardwareConcurrency || 1)) crew.push(worker());
  pump();
  draw();
}
// Small pictures are kept, and only made again when something on them changed.
const thumbKey = (p) =>
  p.c
    ? kindOf(p) +
      blurOf(p) +
      JSON.stringify(p.crop || 0) +
      (own ? own.n : '') +
      JSON.stringify(p.faces, (k, v) =>
        k === 'patch' || k === 'pk' ? undefined : typeof v === 'number' ? Math.round(v * 100) / 100 : v,
      )
    : '-';
function thumb(p, size) {
  const key = thumbKey(p);
  p.th ??= {};
  const o = p.th[size];
  if (o?.key === key) return o.c;
  const c = o?.c || cv(size, size);
  if (p.c) {
    const x = c.getContext('2d');
    drawPhoto(x, p, cropTo(p, 1), 0, 0, size, size);
  }
  p.th[size] = { key, c };
  return c;
}
function grid() {
  const g = $('#grid');
  const T = P.map((p, i) => {
    thumb(p, 240);
    if (!p.tile) {
      const x = el('button', { className: 'x', textContent: '×', title: 'Take out' });
      x.onclick = () => {
        const k = todo.indexOf(p);
        if (k >= 0) todo.splice(k, 1);
        P.splice(P.indexOf(p), 1);
        if (cur === p) cur = null;
        layout();
        draw();
      };
      p.tile = el('div', { className: 'th' }, p.th[240].c, el('b'), x);
      p.tile.p = p;
    }
    p.tile.children[1].textContent = i + 1;
    p.tile.classList.toggle('busy', p.state === 'open' || p.state === 'wait');
    p.tile.classList.remove('lift', 'to', 'after');
    return p.tile;
  });
  if (T.length !== g.children.length || T.some((t, i) => g.children[i] !== t)) g.replaceChildren(...T);
  $('#none').hidden = P.length > 0;
  g.hidden = !P.length;
  $('#more').textContent = P.length ? 'Add more photos' : 'Choose photos';
  $('#hint').hidden = P.length < 2;
  foot();
  stopLine();
}
{
  let t = null,
    lift = null,
    at = null,
    to = null,
    side = 0,
    tapped = null;
  const g = $('#grid'),
    end = (ok) => {
      clearTimeout(t);
      if (lift) {
        if (ok && to && to !== lift) {
          const a = P.indexOf(lift.p);
          P.splice(a, 1);
          P.splice(P.indexOf(to.p) + side, 0, lift.p);
          layout();
        }
        lift = null;
        draw();
      }
      to = null;
    }; // hold and drag to put in order
  g.addEventListener('pointerdown', (e) => {
    const h = e.target.closest('.th');
    if (!h || e.target.closest('.x')) return;
    at = [e.clientX, e.clientY];
    tapped = h;
    t = setTimeout(() => {
      tapped = null;
      lift = h;
      h.classList.add('lift');
      navigator.vibrate?.(20);
    }, 260);
  });
  addEventListener('pointermove', (e) => {
    if (!lift) {
      if (at && Math.hypot(e.clientX - at[0], e.clientY - at[1]) > 9) {
        clearTimeout(t);
        tapped = null;
      }
      return;
    }
    const h = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.th');
    g.querySelectorAll('.to').forEach((q) => q.classList.remove('to', 'after'));
    to = null;
    if (h) {
      const b = h.getBoundingClientRect();
      to = h;
      side = e.clientX > b.left + b.width / 2 ? 1 : 0;
      h.classList.add('to');
      h.classList.toggle('after', !!side);
    }
  });
  g.addEventListener('click', (e) => {
    const h = tapped;
    tapped = null;
    if (h && h.p.c && !e.target.closest('.x')) showPhoto(P.indexOf(h.p));
  });
  addEventListener('pointerup', () => {
    at = null;
    end(true);
  });
  addEventListener('pointercancel', () => {
    at = null;
    tapped = null;
    if (!lift) end(false);
  });
  document.addEventListener(
    'touchmove',
    (e) => {
      if (lift) e.preventDefault();
    },
    { passive: false },
  );
  g.addEventListener('contextmenu', (e) => e.preventDefault());
}

/* ── covering faces ────────────────────────────────────── */
// Tap a cover to choose it. From then on your fingers may be anywhere: one moves it, two size and turn it.
let fk = 1,
  under = null; // the big photo without the chosen cover, so moving one doesn't draw everything again
function faces() {
  if (!cur || !P.includes(cur)) {
    cur = P[0];
    face = null;
  }
  if (!cur) return;
  if (face && !cur.faces.includes(face)) face = null;
  faceTools(cur); // first, because the buttons decide how much room is left for the photo
  under = null;
  stage();
}
function stage() {
  const p = cur,
    st = $('#stage').getBoundingClientRect(),
    c = $('#fc'),
    d = Math.min(2, devicePixelRatio || 1);
  if (!p || st.width < 10) return;
  const k = Math.min(st.width / p.w, st.height / p.h),
    W = Math.round(p.w * k * d),
    H = Math.round(p.h * k * d);
  fk = k;
  if (c.width !== W || c.height !== H) {
    c.style.width = p.w * k + 'px';
    c.style.height = p.h * k + 'px';
    c.width = W;
    c.height = H;
    under = null;
  }
  if (!under) {
    under = cv(W, H);
    drawPhoto(under.getContext('2d'), p, { x: 0, y: 0, w: p.w, h: p.h }, 0, 0, W, H, face);
  }
  const x = c.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.drawImage(under, 0, 0);
  x.scale(k * d, k * d);
  if (face) drawCover(x, p, face);
  for (const f of p.faces) {
    if (f.on && f !== face) continue;
    x.setLineDash(f.on ? [] : [8 / k, 6 / k]);
    for (const [w, q] of [
      [5, '#000a'],
      [2.5, f.on ? '#fff' : '#ffb4ab'],
    ]) {
      x.lineWidth = w / k;
      x.strokeStyle = q;
      x.beginPath();
      x.arc(f.x, f.y, f.r, 0, 7);
      x.stroke();
    }
    if (f === face) {
      x.setLineDash([]);
      x.fillStyle = '#1746a2';
      x.strokeStyle = '#fff';
      x.lineWidth = 3 / k;
      x.beginPath();
      x.arc(f.x + f.r * 0.707, f.y + f.r * 0.707, 13 / k, 0, 7);
      x.fill();
      x.stroke();
    }
  }
}
function choose(f) {
  face = f || null;
  if (f) cur.faces.push(...cur.faces.splice(cur.faces.indexOf(f), 1)); // the chosen one lies on top
}
// The small photos, the text and the buttons under the big photo.
function faceTools(p) {
  $('#strip').replaceChildren(
    ...P.map((q) => {
      const t = thumb(q, 104);
      t.className = (q === p ? 'on ' : '') + (q.state !== 'wait' && !q.faces.length ? 'none' : '');
      t.onclick = () => {
        cur = q;
        face = null;
        draw();
      };
      return t;
    }),
  );
  $('#strip .on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  const on = p.faces.filter((f) => f.on).length,
    off = p.faces.length - on;
  $('#ftext').textContent = face
    ? 'One finger anywhere moves it. Two fingers make it bigger, smaller or turn it. Tap beside it when it’s good.'
    : p.state === 'wait'
      ? 'Looking for faces…'
      : !p.faces.length
        ? (p.state === 'failed' ? 'The face finder did not work here. ' : 'No face found. ') +
          'If you see one, tap it to cover it.'
        : (on ? `${on} covered` : 'Nothing covered') +
          (off ? `, ${off} shown on purpose (dashed ring)` : '') +
          '. Tap one to change only that one.';
  chips();
}
const ownWay = () =>
  P.filter((p) => p.kind || p.blur).length +
  P.reduce((a, p) => a + p.faces.filter((f) => f.kind || f.blur).length, 0);
// One place that changes a cover. Whatever you set by hand on one face or one photo stays the way it is.
function change(o) {
  if (face) {
    Object.assign(face, o);
    if (o.kind) face.on = true;
  } else if (scope === 'photo') {
    Object.assign(cur, o);
    cur.faces.forEach((f) => Object.keys(o).forEach((k) => (f[k] = null)));
  } else {
    Object.assign(cover, o);
    keep.set('cover', cover);
  }
}
function chips() {
  const now = kindOf(scope === 'photo' || face ? cur : {}, face),
    set = (k) => {
      change({ kind: k });
      draw();
    },
    ch = (t, on, go, off) =>
      el('button', { className: 'chip' + (on ? ' on' : ''), textContent: t, onclick: go, disabled: !!off }),
    then = (f) => () => {
      f();
      draw();
    };
  $('#who').replaceChildren(
    ...(face
      ? [
          el('span', { className: 'lab', textContent: 'This one' }),
          ch('Covered', face.on, then(() => (face.on = true))),
          ch('Shown', !face.on, then(() => (face.on = false))),
          ch(
            'Take away',
            0,
            then(() => {
              cur.faces.splice(cur.faces.indexOf(face), 1);
              face = null;
            }),
          ),
          ch('Done', 0, then(() => (face = null))),
        ]
      : [
          el('span', { className: 'lab', textContent: 'Change' }),
          ch('This photo', scope === 'photo', then(() => (scope = 'photo'))),
          ch('All photos', scope === 'all', then(() => (scope = 'all'))),
          ...(scope === 'all' && ownWay()
            ? [
                ch(
                  `Also the ${ownWay()} I changed myself`,
                  0,
                  then(() =>
                    P.forEach((p) => {
                      p.kind = p.blur = null;
                      p.faces.forEach((f) => (f.kind = f.blur = null));
                    }),
                  ),
                ),
              ]
            : []),
        ]),
  );
  $('#kinds').replaceChildren(
    ...['🐻', '🦊', '🐰', '🐸', '🦄', '🌻', '❤️', '⭐', '☀️', '🎈'].map((k) =>
      el('button', {
        className: 'chip em' + (now === k ? ' on' : ''),
        textContent: k,
        onclick: () => set(k),
      }),
    ),
  );
  $('#kinds').prepend(ch('Blur', now === 'blur', () => set('blur')));
  const f = el('input', { type: 'file', accept: 'image/*' }),
    l = el(own ? 'button' : 'label', {
      className: 'chip' + (now === 'own' ? ' on' : ''),
      textContent: 'My picture',
    });
  if (own) l.onclick = () => set('own');
  else l.append(f);
  $('#kinds').append(l);
  if (own) $('#kinds').append(el('label', { className: 'chip', textContent: 'Change it' }, f));
  f.onchange = async () => {
    const u = URL.createObjectURL(f.files[0]),
      i = new Image();
    i.src = u;
    try {
      await i.decode();
      const c = cv(360, 360);
      c.n = Date.now();
      const a = Math.min(i.naturalWidth, i.naturalHeight),
        x = c.getContext('2d');
      x.fillStyle = '#fff';
      x.fillRect(0, 0, 360, 360);
      x.drawImage(i, (i.naturalWidth - a) / 2, (i.naturalHeight - a) / 2, a, a, 0, 0, 360, 360);
      own = c;
      keep.set('own', c.toDataURL('image/jpeg', 0.9));
      set('own');
    } catch {
      alert('Could not open that picture.');
    }
  };
  $('#soft').hidden = now !== 'blur';
  $('#softt').hidden = now !== 'blur';
  $('#soft').value = 22 - blurOf(scope === 'photo' || face ? cur : {}, face);
}
// The middle, the distance and the angle of one or two fingers.
const hand2 = (at) => {
  const [p, q] = [...at.values()];
  return {
    x: (p[0] + (q?.[0] ?? p[0])) / 2,
    y: (p[1] + (q?.[1] ?? p[1])) / 2,
    d: q ? Math.hypot(p[0] - q[0], p[1] - q[1]) : 0,
    r: q ? Math.atan2(q[1] - p[1], q[0] - p[0]) : 0,
  };
};
{
  const s = $('#stage'),
    at = new Map();
  let g = null, // the start of this movement
    tap = null,
    due = 0;
  const pos = (e) => {
      const b = $('#fc').getBoundingClientRect();
      return [(e.clientX - b.left) / fk, (e.clientY - b.top) / fk];
    },
    hit = ([x, y]) =>
      cur.faces
        .filter((f) => Math.hypot(x - f.x, y - f.y) < Math.max(f.r, 24 / fk))
        .sort((a, b) => a.r - b.r)[0],
    begin = () => (g = at.size && face ? { ...hand2(at), f: { ...face } } : null);
  s.addEventListener('pointerdown', (e) => {
    if (!cur || at.size > 1) return;
    s.setPointerCapture(e.pointerId);
    at.set(e.pointerId, [e.clientX, e.clientY]);
    const q = pos(e);
    tap = at.size === 1 ? { q, x: e.clientX, y: e.clientY, f: hit(q) } : null;
    begin();
    if (tap && face) {
      const h = Math.hypot(q[0] - face.x - face.r * 0.707, q[1] - face.y - face.r * 0.707);
      if (h < 24 / fk && h < Math.hypot(q[0] - face.x, q[1] - face.y)) g.size = 1; // the round handle: size with one finger
    }
  });
  s.addEventListener('pointermove', (e) => {
    if (!at.has(e.pointerId)) return;
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 8) return;
    if (tap && !face && tap.f) {
      choose(tap.f); // dragging a cover that wasn't chosen yet
      faceTools(cur);
      under = null;
      begin();
    }
    tap = null;
    at.set(e.pointerId, [e.clientX, e.clientY]);
    if (!g || !face) return;
    const n = hand2(at),
      big = Math.max(cur.w, cur.h) / 2;
    if (g.size) {
      const [x, y] = pos(e);
      face.r = clamp(Math.hypot(x - face.x, y - face.y), 12, big);
    } else {
      face.x = clamp(g.f.x + (n.x - g.x) / fk, 0, cur.w);
      face.y = clamp(g.f.y + (n.y - g.y) / fk, 0, cur.h);
      if (g.d && n.d) {
        face.r = clamp((g.f.r * n.d) / g.d, 12, big);
        face.a = (g.f.a || 0) + n.r - g.r;
      }
    }
    if (!due)
      due = requestAnimationFrame(() => {
        due = 0;
        stage();
      });
  });
  const up = (e, ok) => {
    if (!at.delete(e.pointerId)) return;
    if (tap && ok) {
      if (tap.f) choose(tap.f);
      else if (face) face = null;
      else {
        const [x, y] = tap.q;
        if (x >= 0 && y >= 0 && x <= cur.w && y <= cur.h) {
          const R = cur.faces.map((f) => f.r).sort((a, b) => a - b),
            f = { x, y, r: R.length ? R[R.length >> 1] : Math.min(cur.w, cur.h) * 0.11, on: true, kind: null };
          cur.faces.push(f);
          face = f;
        }
      }
    }
    tap = null;
    begin();
    if (!at.size) draw();
  };
  s.addEventListener('pointerup', (e) => up(e, true));
  s.addEventListener('pointercancel', (e) => up(e, false));
}
