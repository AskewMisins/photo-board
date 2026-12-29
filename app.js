// Photos, faces and covers. board.js comes after this file and uses the same names.
//
// Short names used everywhere:
//   P      the photos, in order        cur    the photo that is open under "Faces"
//   L      the look of the board       face   the face that was tapped last
//   items  where each photo lies on the board (place, width, tilt)
//   SW     width of one slide in pixels
//   cover  the sticker or blur that is used for all faces; a face can also have its own (face.kind)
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
  oneFace = false,
  own = null;
const cover = { kind: '🐻', blur: 10, ...keep.get('cover', {}) };
const LOOK = {
  mode: 'board',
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
  sel = null;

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
    } else {
      w.free = 1;
      if (d.bad) console.log('not opened:', p.name, d.bad);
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
let slow = 0;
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
  w.postMessage({ id: p.id, file, side: P.length > 25 ? 1500 : 1920 });
}
const kindOf = (f) => f.kind || cover.kind;
// The blur really throws the face away: it is made from a few big dots, and what lies between them is gone from the file.
function patch(p, f) {
  const key = [f.x, f.y, f.r, cover.blur].map(Math.round).join();
  if (f.pk === key) return f.patch;
  const R = f.r * 1.5,
    n = Math.max(6, Math.round(2.2 * cover.blur)),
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
  const k = kindOf(f),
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
    x.drawImage(own, f.x - r * 0.93, f.y - r * 0.93, r * 1.86, r * 1.86);
    x.restore();
    return;
  }
  x.save();
  x.translate(f.x, f.y);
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
function drawPhoto(x, p, s, dx, dy, dw, dh) {
  x.save();
  x.beginPath();
  x.rect(dx, dy, dw, dh);
  x.clip();
  x.translate(dx, dy);
  x.scale(dw / s.w, dh / s.h);
  x.translate(-s.x, -s.y);
  x.imageSmoothingQuality = 'high';
  x.drawImage(dw / s.w <= p.s.width / p.w ? p.s : p.c, 0, 0, p.w, p.h);
  for (const f of p.faces) drawCover(x, p, f);
  x.restore();
}
function cropTo(p, a) {
  let w = p.w,
    h = p.h;
  if (w / h > a) w = h * a;
  else h = w / a; // cut to a shape, around the faces if there are any
  const F = p.faces,
    mx = F.length
      ? (Math.min(...F.map((f) => f.x - f.r)) + Math.max(...F.map((f) => f.x + f.r))) / 2
      : p.w / 2,
    my = F.length
      ? (Math.min(...F.map((f) => f.y - f.r)) + Math.max(...F.map((f) => f.y + f.r))) / 2 + h * 0.06
      : p.h / 2;
  return { x: clamp(mx - w / 2, 0, p.w - w), y: clamp(my - h / 2, 0, p.h - h), w, h };
}

/* ── photos ────────────────────────────────────────────── */
function add(files) {
  for (const f of files) {
    if (P.length >= 40) {
      alert('40 photos is the most at a time.');
      break;
    }
    const p = {
      id: ++ids,
      file: f.src ? null : f,
      src: f.src,
      name: f.name || 'one photo',
      faces: [],
      state: 'open',
      text: '',
    };
    P.push(p);
    todo.push(p);
  }
  while (crew.length < Math.min(2, navigator.hardwareConcurrency || 1)) crew.push(worker());
  pump();
  draw();
}
// Small pictures are kept, and only made again when something on them changed.
function thumb(p, size) {
  const key = p.c
    ? cover.kind +
      cover.blur +
      (own ? own.n : '') +
      JSON.stringify(p.faces, (k, v) =>
        k === 'patch' || k === 'pk' ? undefined : typeof v === 'number' ? Math.round(v) : v,
      )
    : '-';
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
}
{
  let t = null,
    lift = null,
    at = null,
    to = null,
    side = 0;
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
    t = setTimeout(() => {
      lift = h;
      h.classList.add('lift');
      navigator.vibrate?.(20);
    }, 260);
  });
  addEventListener('pointermove', (e) => {
    if (!lift) {
      if (at && Math.hypot(e.clientX - at[0], e.clientY - at[1]) > 9) clearTimeout(t);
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
  addEventListener('pointerup', () => {
    at = null;
    end(true);
  });
  addEventListener('pointercancel', () => {
    at = null;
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
let fk = 1;
function faces() {
  if (!cur || !P.includes(cur)) {
    cur = P[0];
    face = null;
  }
  if (!cur) return;
  const p = cur;
  faceTools(p); // first, because the buttons decide how much room is left for the photo
  const st = $('#stage').getBoundingClientRect(),
    c = $('#fc'),
    d = Math.min(2, devicePixelRatio || 1);
  if (st.width < 10) return;
  const k = Math.min(st.width / p.w, st.height / p.h);
  fk = k;
  c.style.width = p.w * k + 'px';
  c.style.height = p.h * k + 'px';
  c.width = Math.round(p.w * k * d);
  c.height = Math.round(p.h * k * d);
  const x = c.getContext('2d');
  drawPhoto(x, p, { x: 0, y: 0, w: p.w, h: p.h }, 0, 0, c.width, c.height);
  x.scale(k * d, k * d);
  x.lineWidth = 2.5 / k;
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
  $('#ftext').textContent =
    p.state === 'wait'
      ? 'Looking for faces…'
      : !p.faces.length
        ? (p.state === 'failed' ? 'The face finder did not work here. ' : 'No face found. ') +
          'If you see one, tap it to cover it.'
        : (on ? `${on} covered` : 'Nothing covered') +
          (off ? `, ${off} shown (dashed ring)` : '') +
          '. Tap a face to switch.';
  chips();
}
function chips() {
  const now = oneFace && face ? kindOf(face) : cover.kind,
    set = (k) => {
      if (oneFace && face) {
        face.kind = k;
        face.on = true;
      } else {
        cover.kind = k;
        P.forEach((p) => p.faces.forEach((f) => (f.kind = null)));
        keep.set('cover', cover);
      }
      draw();
    };
  $('#kinds').replaceChildren(
    ...['🐻', '🦊', '🐰', '🐸', '🦄', '🌻', '❤️', '⭐', '☀️', '🎈'].map((k) =>
      el('button', {
        className: 'chip em' + (now === k ? ' on' : ''),
        textContent: k,
        onclick: () => set(k),
      }),
    ),
    el('button', {
      className: 'chip' + (now === 'blur' ? ' on' : ''),
      textContent: 'Blur',
      onclick: () => set('blur'),
    }),
  );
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
  $('#who').replaceChildren(
    ...[
      [false, 'All faces'],
      [true, 'Only this one'],
    ].map(([v, t]) =>
      el('button', {
        className: 'chip' + (oneFace === v ? ' on' : ''),
        textContent: t,
        disabled: v && !face,
        onclick: () => {
          oneFace = v;
          draw();
        },
      }),
    ),
    ...(face
      ? [
          el('button', {
            className: 'chip',
            textContent: 'Remove',
            onclick: () => {
              cur.faces.splice(cur.faces.indexOf(face), 1);
              face = null;
              oneFace = false;
              draw();
            },
          }),
        ]
      : []),
  );
  $('#soft').hidden = now !== 'blur';
  $('#softt').hidden = now !== 'blur';
}
{
  const c = $('#fc');
  let g = null;
  const pos = (e) => {
    const b = c.getBoundingClientRect();
    return [(e.clientX - b.left) / fk, (e.clientY - b.top) / fk];
  };
  c.addEventListener('pointerdown', (e) => {
    if (!cur || g) return;
    const [x, y] = pos(e);
    c.setPointerCapture(e.pointerId);
    const m = 24 / fk;
    const hd = face && Math.hypot(x - face.x - face.r * 0.707, y - face.y - face.r * 0.707);
    if (face && hd < m && hd < Math.hypot(x - face.x, y - face.y)) return (g = { f: face, size: 1, x, y });
    const f = cur.faces
      .filter((f) => Math.hypot(x - f.x, y - f.y) < Math.max(f.r, m))
      .sort((a, b) => a.r - b.r)[0];
    g = { f, x, y, ox: f?.x, oy: f?.y };
  });
  c.addEventListener('pointermove', (e) => {
    if (!g) return;
    const [x, y] = pos(e);
    if (!g.moved && Math.hypot(x - g.x, y - g.y) * fk < 8) return;
    g.moved = 1;
    if (!g.f) return;
    face = g.f;
    if (g.size) g.f.r = clamp(Math.hypot(x - g.f.x, y - g.f.y), 12, Math.max(cur.w, cur.h) / 2);
    else {
      g.f.x = clamp(g.ox + x - g.x, 0, cur.w);
      g.f.y = clamp(g.oy + y - g.y, 0, cur.h);
    }
    draw();
  });
  c.addEventListener('pointerup', () => {
    if (!g) return;
    if (!g.moved && !g.size) {
      if (g.f) {
        g.f.on = !g.f.on;
        face = g.f;
      } else {
        const F = P.flatMap((p) => (p === cur ? p.faces : []));
        face = {
          x: g.x,
          y: g.y,
          r: F.length
            ? F.map((f) => f.r).sort((a, b) => a - b)[F.length >> 1]
            : Math.min(cur.w, cur.h) * 0.11,
          on: true,
          kind: null,
        };
        cur.faces.push(face);
      }
    }
    g = null;
    draw();
  });
  c.addEventListener('pointercancel', () => (g = null));
}
