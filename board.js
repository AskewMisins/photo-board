/* ── the board ─────────────────────────────────────────── */
// Measures on the board: one slide is 1080 wide, L.shape high; photo i has a middle (x, y), a width w and a tilt.
// A frame normally cuts a little off. "Whole photo" gives the frame the shape of the photo instead, and that
// happens by itself when a head would be cut off.
const usual = (p) => (L.frame === 'polaroid' ? 1 : clamp(p.w / p.h, 0.7, 1.5)),
  whole = (p) => p.whole ?? !headsFit(p, usual(p)),
  ratio = (p) => (whole(p) ? clamp(p.w / p.h, 0.45, 2.4) : usual(p));
function form(p, w) {
  const a = ratio(p);
  if (L.frame === 'polaroid') {
    const s = w * 0.88,
      ph = a < 1 ? s * 1.12 : s / a,
      pw = a < 1 ? ph * a : s,
      b = w * 0.06;
    return { W: pw + 2 * b, H: ph + w * 0.32 - (a === 1 ? 0 : w * 0.02), b, pw, ph };
  }
  const k = L.mode === 'single' ? 1 : Math.sqrt(a) * 0.98,
    pw = w * k,
    ph = pw / a,
    b = L.frame === 'print' ? w * 0.035 : 0;
  return { W: pw + 2 * b, H: ph + 2 * b, b, pw, ph };
}
const pic = (p, f) => cropTo(p, f.pw / f.ph);
const MONTHS =
  'January February March April May June July August September October November December'.split(' ');
const monthOf = (p) => {
  if (p.month) return p.month;
  if (!p.date) return '';
  const d = new Date(p.date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
// Lays photos over each other in a box. Tries many ways and keeps the one where no face lies under another photo,
// no face is on the edge between two slides, and nothing is hidden for the most part.
function pile(list, X, Y, W, H, size, r) {
  const n = list.length;
  // column by column, so the photos keep their order from left to right
  const rows = clamp(Math.round(Math.sqrt((n * H) / W)), 1, n),
    cols = Math.ceil(n / rows);
  let best = null;
  for (let t = 0; t < (n > 25 ? 40 : 70); t++) {
    const order = list.map((_, i) => [r(), i]).sort((a, b) => a[0] - b[0]);
    const way = list.map((p, i) => {
      const col = Math.floor(i / rows),
        cw = W / cols,
        ch = H / Math.min(rows, n - col * rows),
        loose = n > 1 ? 1 : 0.2,
        w = size * (0.93 + r() * 0.16),
        f = form(p, w);
      const x = X + cw * (col + 0.5) + (r() - 0.5) * cw * 0.34 * loose,
        y = Y + ch * ((i % rows) + 0.5 + (col % 2 ? 0.07 : -0.07) * loose) + (r() - 0.5) * ch * 0.3 * loose;
      return {
        x: f.W > W ? X + W / 2 : clamp(x, X + f.W * 0.47, X + W - f.W * 0.47),
        y: f.H > H ? Y + H / 2 : clamp(y, Y + f.H * 0.48, Y + H - f.H * 0.48),
        w,
        f,
        a: (r() - 0.5) * 0.2 * L.tilt,
      };
    });
    order.forEach(([, i], z) => (way[i].z = z));
    let bad = 0;
    for (let i = 0; i < n; i++) {
      const q = way[i],
        s = pic(list[i], q.f),
        k = q.f.pw / s.w,
        L0 = q.x - q.f.W / 2,
        T0 = q.y - q.f.H / 2;
      const F = list[i].faces.map((c) => [
        L0 + q.f.b + (c.x - s.x) * k,
        T0 + q.f.b + (c.y - s.y) * k,
        Math.max(26, c.r * k * 0.95),
      ]);
      for (const [u, v, o] of F) {
        const e = Math.round(u / SW) * SW;
        if (e > 0 && e < slides * SW && Math.abs(u - e) < o) bad += 3;
        if (v - o < 6 || v + o > L.shape - 6) bad += 3;
      }
      let hid = 0;
      for (let j = 0; j < n; j++) {
        const g = way[j];
        if (j === i || g.z < q.z || Math.abs(g.x - q.x) > (g.f.W + q.f.W) / 2) continue;
        const l = g.x - g.f.W / 2,
          t0 = g.y - g.f.H / 2;
        const ow = Math.min(l + g.f.W, L0 + q.f.W) - Math.max(l, L0),
          oh = Math.min(t0 + g.f.H, T0 + q.f.H) - Math.max(t0, T0);
        if (ow <= 0 || oh <= 0) continue;
        hid += (ow * oh) / (q.f.W * q.f.H);
        for (const [u, v, o] of F)
          if (u + o > l && u - o < l + g.f.W && v + o > t0 && v - o < t0 + g.f.H) bad += 2;
      }
      bad += hid > 0.3 ? (hid - 0.3) * 6 : 0;
    }
    if (!best || bad < best.bad) best = { bad, way };
    if (!bad) break;
  }
  list.forEach((p, i) => {
    const { x, y, w, a, z } = best.way[i];
    items.set(p.id, { x, y, w, a, z: z + (list.z || 0) });
  });
}
// How big the photos are, so that together they cover a little more than the box.
const pileSize = (list, W, H, most) =>
  clamp(Math.sqrt((1.3 * W * H) / list.length) * 0.94, 300, Math.min(most, H * 0.72));
function yearLayout(r) {
  const G = new Map();
  for (const p of [...P].sort((a, b) => monthOf(a).localeCompare(monthOf(b)) || a.date - b.date)) {
    const m = monthOf(p);
    G.set(m, [...(G.get(m) || []), p]);
  }
  if (G.has('')) {
    const none = G.get(''); // photos without a date go last
    G.delete('');
    G.set('', none);
  }
  const first = L.title ? 1 : 0;
  let per = 5;
  const need = () => first + [...G.values()].reduce((a, l) => a + Math.ceil(l.length / per), 0);
  while (need() > 20 && per < MAX) per++;
  slides = clamp(need(), 1, 20);
  const years = new Set([...G.keys()].filter(Boolean).map((m) => m.slice(0, 4)));
  let k = first,
    z = 0;
  for (const [m, l] of G) {
    const n = Math.ceil(l.length / per),
      top = m ? 215 : 60;
    if (k >= 20) k = 19;
    l.z = z;
    pile(l, k * SW + 35, top, n * SW - 70, L.shape - top - 40, pileSize(l, n * SW, L.shape - top, 860), r);
    z += l.length;
    if (m) labels.push({ x: k * SW + 70, y: 125, t: MONTHS[m.slice(5) - 1] + (years.size > 1 ? ' ' + m.slice(0, 4) : '') });
    k += n;
  }
}
function layout() {
  items.clear();
  labels = [];
  sel = null;
  const n = P.length,
    H = L.shape;
  if (!n || P.some((p) => !p.c)) {
    slides = 1;
    return;
  }
  const r = rnd(L.seed * 7919);
  if (L.mode === 'single') {
    slides = Math.min(20, n);
    P.forEach((p, i) => {
      if (i >= 20) return;
      let w = SW - 130,
        f = form(p, w);
      const k = Math.min(1, (H - 150) / f.H);
      items.set(p.id, { x: SW * (i + 0.5), y: H / 2, w: w * k, a: 0, z: i });
    });
    return;
  }
  if (L.plan === 'year') return yearLayout(r);
  if (L.slots) {
    const per = L.slotSlides;
    P.forEach((p, i) => {
      const s = L.slots[i % L.slots.length],
        m = Math.floor(i / L.slots.length) * per;
      items.set(p.id, { x: s.x + m * SW, y: s.y * H, w: s.w, a: s.a, z: i });
    });
    fit();
    return;
  }
  const lead = L.title ? 560 : 0;
  if (L.plan === 'drop') {
    let d = { 1: 2, 1.5: 3, 2.2: 4.5, 3: 6 }[L.dens] || 3;
    while (Math.ceil(n / d + lead / SW) > 20) d += 0.2;
    slides = clamp(Math.ceil(n / d + lead / SW - 0.01), 1, 20);
    const W = slides * SW - lead;
    return pile([...P], lead + 20, 30, W - 40, H - 60, pileSize(P, W, H, 940), r);
  }
  let d = L.dens;
  while (Math.ceil(n / d + lead / SW) > 20) d += 0.1;
  slides = clamp(Math.ceil(n / d + lead / SW - 0.01), 1, 20);
  const W = slides * SW - lead,
    step = W / n,
    size = (d < 1.2 ? 880 : d < 1.8 ? 730 : d < 2.6 ? 590 : 490) * Math.min(1, H / 1250),
    rows = d < 1.2 ? [0.5] : d < 2.6 ? [0.29, 0.7] : [0.24, 0.74, 0.49];
  P.forEach((p, i) => {
    const f = form(p, size),
      a = (r() - 0.5) * 0.2 * L.tilt,
      up = i + (L.seed % 2);
    let y = H * rows[up % rows.length] + (r() - 0.5) * H * 0.07,
      x = lead + step * (i + 0.5) + (r() - 0.5) * step * 0.2;
    x = clamp(x, (i ? 0 : lead) + f.W / 2 + 30, slides * SW - f.W / 2 - 30);
    y = clamp(y, f.H / 2 + 60, Math.max(f.H / 2 + 60, H - f.H / 2 - 70));
    const s = pic(p, f),
      k = f.pw / s.w,
      F = p.faces.map((q) => [x - f.W / 2 + f.b + (q.x - s.x) * k, q.r * k * 0.8]),
      cut = (m) =>
        F.some(([u, v]) => {
          const e = Math.round((u + m) / SW) * SW;
          return e > 0 && e < slides * SW && Math.abs(u + m - e) < v;
        }); // the edge between two slides never runs through a face
    let m = 0;
    for (let t = 0; t <= 260 && cut(m); t += 20)
      for (const g of [t, -t])
        if (!cut(g) && x + g > f.W / 2 + 20 && x + g < slides * SW - f.W / 2 - 20) {
          m = g;
          break;
        }
    items.set(p.id, { x: x + m, y, w: size, a, z: Math.floor(r() * 1000) });
  });
}
function fit() {
  let m = 1;
  for (const [id, t] of items) {
    const p = P.find((q) => q.id === id);
    m = Math.max(m, t.x + form(p, t.w).W / 2 - 60);
  }
  slides = clamp(Math.ceil(m / SW), 1, 20);
}

const tiles = {},
  dark = (c) => {
    const n = parseInt(c.slice(1), 16);
    return (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 < 130;
  };
function cork() {
  if (tiles.cork) return tiles.cork;
  const c = cv(540, 540),
    x = c.getContext('2d'),
    r = rnd(5);
  x.fillStyle = '#c4945c';
  x.fillRect(0, 0, 540, 540);
  const col = ['#a9753f', '#d9b07a', '#8d5d30', '#e6c592', '#b5834b', '#6f4622'];
  for (let i = 0; i < 5200; i++) {
    const u = r() * 540,
      v = r() * 540,
      a = 1 + r() * 4.5,
      b = 1 + r() * 2.5,
      t = r() * 3;
    x.fillStyle = col[(r() * col.length) | 0];
    x.globalAlpha = 0.18 + r() * 0.4;
    for (const p of [0, 540, -540])
      for (const q of [0, 540, -540]) {
        if (u + p < -8 || u + p > 548 || v + q < -8 || v + q > 548) continue;
        x.beginPath();
        x.ellipse(u + p, v + q, a, b, t, 0, 7);
        x.fill();
      }
  }
  return (tiles.cork = c);
}
// Sand, brown paper and a black album page: one tile that repeats without a seam.
function paper(kind) {
  if (tiles[kind]) return tiles[kind];
  const c = cv(540, 540),
    x = c.getContext('2d'),
    r = rnd(kind.length * 13),
    [base, dots, much] = {
      sand: ['#dcc79f', ['#b99a66', '#f4e6c4', '#a98852', '#fff6e0', '#8f7040'], 0.34],
      kraft: ['#b88d5e', ['#a1784b', '#cda678', '#8d673d', '#d9b88d'], 0.3],
      album: ['#211f1d', ['#2e2b28', '#171513', '#383430'], 0.5],
    }[kind];
  x.fillStyle = base;
  x.fillRect(0, 0, 540, 540);
  for (let i = 0; i < (kind === 'sand' ? 14000 : 5200); i++) {
    const u = r() * 540,
      v = r() * 540,
      a = kind === 'sand' ? 0.6 + r() * 1.3 : 1.5 + r() * 9,
      b = kind === 'sand' ? a : 0.4 + r() * 0.7,
      t = r() * 3.2;
    x.fillStyle = dots[(r() * dots.length) | 0];
    x.globalAlpha = r() * much;
    for (const p of [0, 540, -540])
      for (const q of [0, 540, -540]) {
        if (u + p < -10 || u + p > 550 || v + q < -10 || v + q > 550) continue;
        x.beginPath();
        x.ellipse(u + p, v + q, a, b, t, 0, 7);
        x.fill();
      }
  }
  return (tiles[kind] = c);
}
function background(x, k) {
  const H = L.shape,
    X = k * SW,
    W = slides * SW; // x already stands in board measures; draws slide k
  if (SCENES[L.bg]) {
    x.save();
    x.beginPath();
    x.rect(X, 0, SW, H);
    x.clip();
    SCENES[L.bg].paint(x, k, X, H, W);
    x.restore();
  } else if (L.bg === 'white') {
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#fbfcfc');
    g.addColorStop(1, '#e9edee');
    x.fillStyle = g;
    x.fillRect(X, 0, SW, H);
    const r = rnd(11);
    x.lineCap = 'round';
    for (let i = 0; i < slides * 5; i++) {
      const u = r() * W,
        v = 80 + r() * (H - 160),
        l = 120 + r() * 300,
        c = ['#2f5fb3', '#3a4648', '#a83a3a', '#2f7d57'][(r() * 4) | 0];
      x.strokeStyle = c;
      x.globalAlpha = 0.022 + r() * 0.025;
      x.lineWidth = 26 + r() * 40;
      x.beginPath();
      x.moveTo(u, v);
      x.quadraticCurveTo(u + l / 2, v - 50 + r() * 100, u + l, v + r() * 30);
      x.stroke();
    }
    x.globalAlpha = 1;
    for (const [y, h] of [
      [0, 26],
      [H - 34, 34],
    ]) {
      const m = x.createLinearGradient(0, y, 0, y + h);
      m.addColorStop(0, '#dfe4e6');
      m.addColorStop(0.35, '#f7f9f9');
      m.addColorStop(1, '#9ea8ab');
      x.fillStyle = m;
      x.fillRect(X, y, SW, h);
    }
    x.fillStyle = '#0000001c';
    x.fillRect(X, 26, SW, 7);
    for (const e of [0, W - 26]) {
      const m = x.createLinearGradient(e, 0, e + 26, 0);
      m.addColorStop(0, '#c6cdcf');
      m.addColorStop(0.5, '#f5f7f7');
      m.addColorStop(1, '#aab3b6');
      x.fillStyle = m;
      x.fillRect(e, 0, 26, H);
    }
  } else if (L.bg === 'cork') {
    x.save();
    x.fillStyle = x.createPattern(cork(), 'repeat');
    x.fillRect(X, 0, SW, H);
    x.restore();
  } else if (L.bg === 'wood') {
    const r = rnd(3),
      h = 192;
    for (let i = 0; i * h < H; i++) {
      const y = i * h,
        t = r();
      x.fillStyle = `hsl(${26 + t * 6} ${32 + t * 8}% ${36 + t * 9}%)`;
      x.fillRect(X, y, SW, h);
      for (let j = 0; j < 26; j++) {
        const v = y + r() * h,
          f = 0.0016 + r() * 0.002,
          q = r() * 7,
          m = 3 + r() * 8;
        x.strokeStyle = r() < 0.6 ? '#2a1608' : '#e2b98a';
        x.globalAlpha = 0.07 + r() * 0.13;
        x.lineWidth = 1 + r() * 2.5;
        x.beginPath();
        for (let u = X - 10; u <= X + SW + 10; u += 30) {
          const w = clamp(
            v + Math.sin(u * f + q) * m + Math.sin(u * f * 2.7 + q * 2) * m * 0.3,
            y + 2,
            y + h - 3,
          );
          u === X - 10 ? x.moveTo(u, w) : x.lineTo(u, w);
        }
        x.stroke();
      }
      x.globalAlpha = 1;
      x.fillStyle = '#1b0d05';
      x.fillRect(X, y + h - 4, SW, 4);
      x.fillStyle = '#ffffff14';
      x.fillRect(X, y, SW, 3);
    }
  } else if (L.bg === 'sand' || L.bg === 'kraft' || L.bg === 'album') {
    x.save();
    x.fillStyle = x.createPattern(paper(L.bg), 'repeat');
    x.fillRect(X, 0, SW, H);
    x.restore();
    if (L.bg === 'sand') {
      const r = rnd(21); // what the wind leaves behind; the lines run on over all slides
      for (let i = 0; i < 26; i++) {
        const y = (i + 0.5) * (H / 26) + (r() - 0.5) * 30,
          f = 0.002 + r() * 0.0015,
          q = r() * 7;
        for (const [dy, c] of [
          [0, '#8a6a3c'],
          [7, '#fff3d6'],
        ]) {
          x.strokeStyle = c;
          x.globalAlpha = 0.16;
          x.lineWidth = 9;
          x.beginPath();
          for (let u = X - 20; u <= X + SW + 20; u += 27) {
            const v = y + dy + Math.sin(u * f + q) * 24 + Math.sin(u * f * 3.1 + q * 2) * 7;
            u === X - 20 ? x.moveTo(u, v) : x.lineTo(u, v);
          }
          x.stroke();
        }
      }
      x.globalAlpha = 1;
    }
  } else if (L.bg === 'photo') {
    const c = blurred();
    x.save();
    x.imageSmoothingQuality = 'high';
    x.translate(X, 0);
    if (k % 2) {
      x.translate(SW, 0);
      x.scale(-1, 1); // every second slide is a mirror, so the edges fit together
    }
    x.drawImage(c, 6, 6, c.width - 12, c.height - 12, 0, 0, SW, H);
    x.restore();
    x.fillStyle = '#0b0e0d52';
    x.fillRect(X, 0, SW, H);
  } else {
    x.fillStyle = L.color;
    x.fillRect(X, 0, SW, H);
  }
}
// The first photo, covers and all, as soft colours behind everything.
function blurred() {
  const p = P[0],
    key = [p.id, H_(), JSON.stringify(p.faces.map((f) => [f.on, Math.round(f.x), Math.round(f.y), Math.round(f.r), kindOf(p, f)]))].join();
  if (tiles.photo?.key === key) return tiles.photo;
  const w = 180,
    h = Math.round((w * L.shape) / SW),
    a = cv(w, h),
    c = cv(w, h);
  drawPhoto(a.getContext('2d'), p, cropTo(p, w / h, true), 0, 0, w, h);
  const x = c.getContext('2d');
  x.filter = 'blur(9px) saturate(1.25)';
  x.drawImage(a, -14, -14, w + 28, h + 28);
  c.key = key;
  return (tiles.photo = c);
}
const H_ = () => L.shape;
function fastener(x, f, i) {
  const r = rnd(i * 31 + 5),
    y = -f.H / 2;
  if (L.mode === 'single' || L.plan !== 'rows') return; // photos in a pile just lie there
  x.save();
  if (L.bg === 'white' || SCENES[L.bg]?.pins) {
    const c = ['#c8322b', '#2458b8', '#1f2527', '#e2b21a', '#2c8a57'][i % 5],
      R = 25,
      Y = y + R + 2;
    x.shadowColor = '#0007';
    x.shadowBlur = 10;
    x.shadowOffsetY = 5;
    x.fillStyle = c;
    x.beginPath();
    x.arc(0, Y, R, 0, 7);
    x.fill();
    x.shadowColor = '#0000';
    const g = x.createRadialGradient(-8, Y - 9, 2, 0, Y, R);
    g.addColorStop(0, '#ffffffb0');
    g.addColorStop(0.45, '#ffffff18');
    g.addColorStop(1, '#00000040');
    x.fillStyle = g;
    x.beginPath();
    x.arc(0, Y, R, 0, 7);
    x.fill();
  } else if (L.bg === 'cork') {
    const c = ['#d23b2f', '#2d66c4', '#e6b325', '#2f9a5f', '#f2f2ee'][i % 5],
      Y = y + 26;
    x.strokeStyle = '#0005';
    x.lineWidth = 5;
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(2, Y + 4);
    x.lineTo(20, Y + 24);
    x.stroke();
    x.shadowColor = '#0006';
    x.shadowBlur = 6;
    x.shadowOffsetY = 3;
    x.fillStyle = c;
    x.beginPath();
    x.arc(0, Y, 17, 0, 7);
    x.fill();
    x.shadowColor = '#0000';
    x.fillStyle = '#0002';
    x.beginPath();
    x.arc(0, Y, 17, 0, 7);
    x.fill();
    x.fillStyle = c;
    x.beginPath();
    x.arc(-3, Y - 4, 12, 0, 7);
    x.fill();
    x.fillStyle = '#ffffff90';
    x.beginPath();
    x.arc(-7, Y - 8, 4, 0, 7);
    x.fill();
  } else if (L.bg === 'album') {
    x.fillStyle = '#efe6d2';
    const s = Math.min(64, f.W * 0.13);
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const X = (u * f.W) / 2 + u * 7,
        Y = (v * f.H) / 2 + v * 7;
      x.beginPath();
      x.moveTo(X, Y);
      x.lineTo(X - u * s, Y);
      x.lineTo(X, Y - v * s);
      x.fill();
    }
  } else if (L.bg === 'plain' || L.bg === 'kraft' || SCENES[L.bg]?.tape) {
    x.translate(0, y + 4);
    x.rotate((r() - 0.5) * 0.16);
    const w = Math.min(200, f.W * 0.34),
      h = 52;
    x.fillStyle = L.bg === 'kraft' ? ['#f3ead2e0', '#d7e0d0e0', '#e9d3c0e0'][i % 3] : L.bg === 'plain' && dark(L.color) ? '#e9e2c9d8' : ['#f0d9a4d8', '#b9d6c6d8', '#e7b9b0d8', '#b7c9e6d8'][i % 4];
    x.shadowColor = '#0002';
    x.shadowBlur = 5;
    x.beginPath();
    x.moveTo(-w / 2, -h / 2);
    x.lineTo(w / 2, -h / 2);
    for (let j = 1; j <= 6; j++) x.lineTo(w / 2 - (j % 2 ? 6 : 0), -h / 2 + (h * j) / 6);
    x.lineTo(-w / 2, h / 2);
    for (let j = 5; j >= 0; j--) x.lineTo(-w / 2 + (j % 2 ? 6 : 0), -h / 2 + (h * j) / 6);
    x.fill();
  }
  x.restore();
}
const PEN = '"Caveat",cursive';
function item(x, p, t, i) {
  const f = form(p, t.w);
  x.save();
  x.translate(t.x, t.y);
  x.rotate(t.a);
  if (L.frame !== 'none' || L.bg !== 'plain' || L.mode !== 'single') {
    const s = x.getTransform().a; // shadows don't follow the scale by themselves
    x.save();
    x.shadowColor = L.bg === 'white' ? '#0005' : '#0009';
    x.shadowBlur = (L.plan === 'rows' ? 26 : 34) * Math.min(1, s * 1.4);
    x.shadowOffsetY = 12 * Math.min(1, s * 1.4);
    x.fillStyle = '#fdfcf8';
    x.fillRect(-f.W / 2, -f.H / 2, f.W, f.H);
    x.restore();
  }
  drawPhoto(x, p, pic(p, f), -f.W / 2 + f.b, -f.H / 2 + f.b, f.pw, f.ph);
  if (L.frame === 'polaroid') {
    x.strokeStyle = '#0000001f';
    x.lineWidth = 1.5;
    x.strokeRect(-f.W / 2 + f.b, -f.H / 2 + f.b, f.pw, f.ph);
  }
  if (p.text && L.frame === 'polaroid') {
    let z = f.W * 0.13;
    x.fillStyle = '#26303a';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    do x.font = `600 ${z}px ${PEN}`;
    while (x.measureText(p.text).width > f.pw && (z -= 2) > 14);
    x.fillText(p.text, 0, f.H / 2 - (f.H - f.b - f.ph) / 2 + 4);
  }
  fastener(x, f, i);
  x.restore();
}
const ink = () =>
  SCENES[L.bg]
    ? SCENES[L.bg].light
      ? '#fff8ea'
      : L.bg === 'notebook'
        ? '#1d4fa8'
        : '#2b170a'
    : L.bg === 'white'
    ? '#1d4fa8'
    : L.bg === 'cork' || L.bg === 'kraft' || L.bg === 'sand'
      ? '#2b170a'
      : L.bg !== 'plain' || dark(L.color)
        ? '#fff8ea'
        : '#1d4fa8';
function months(x, k) {
  if (L.mode !== 'board' || L.plan !== 'year') return;
  for (const l of labels) {
    if (Math.floor(l.x / SW) !== k) continue;
    x.save();
    x.translate(l.x, l.y);
    x.rotate(-0.035);
    x.font = `600 ${l.t.length > 11 ? 130 : 165}px ${PEN}`;
    x.textBaseline = 'middle';
    x.fillStyle = ink();
    if (L.bg === 'photo' || SCENES[L.bg]?.light) {
      x.shadowColor = '#0009';
      x.shadowBlur = 22;
    }
    x.fillText(l.t, 0, 0);
    x.restore();
  }
}
function title(x) {
  if (!L.title || L.mode !== 'board') return;
  const lines = [];
  const alone = L.plan === 'year'; // then the words have the first slide for themselves
  let z = alone ? 330 : 150,
    W = alone ? 860 : 500;
  do {
    x.font = `600 ${z}px ${PEN}`;
    lines.length = 0;
    let l = '';
    for (const w of L.title.split(/\s+/)) {
      const n = l ? l + ' ' + w : w;
      if (x.measureText(n).width > W && l) {
        lines.push(l);
        l = w;
      } else l = n;
    }
    lines.push(l);
    z -= 6;
  } while ((lines.some((l) => x.measureText(l).width > W) || lines.length * z > L.shape * 0.7) && z > 40);
  if (alone) z += 6;
  x.save();
  x.translate(alone ? SW / 2 : 300, L.shape / 2);
  x.rotate(-0.05);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillStyle = ink();
  lines.forEach((l, i) => x.fillText(l, 0, (i - (lines.length - 1) / 2) * z * 0.95));
  x.restore();
}
function slide(k, w) {
  const c = cv(w, (w * L.shape) / SW),
    x = c.getContext('2d'),
    s = c.width / SW;
  x.scale(s, s);
  x.translate(-k * SW, 0);
  background(x, k);
  title(x);
  for (const [p, t, i] of P.map((p, i) => [p, items.get(p.id), i])
    .filter((q) => q[1])
    .sort((a, b) => a[1].z - b[1].z)) {
    const R = t.w * 1.2;
    if (t.x + R > k * SW && t.x - R < (k + 1) * SW) item(x, p, t, i);
  }
  months(x, k);
  return c;
}

let bs = 1,
  drawing = 0;
function board() {
  const plain = L.mode === 'photos';
  $('#board').classList.toggle('hold', !!sel);
  $('#board').style.display = plain ? 'none' : '';
  $('#plainnote').hidden = !plain;
  if (plain) {
    dots();
    looks();
    return;
  }
  const b = $('#board').getBoundingClientRect();
  if (b.width < 10) return;
  const w = Math.floor(Math.min(b.width, ((b.height - 4) * SW) / L.shape)),
    d = Math.min(2, devicePixelRatio || 1);
  bs = w / SW;
  if (!plain) {
    const mine = ++drawing,
      side = Math.max(0, (b.width - w) / 2),
      at = $('#board').scrollLeft;
    $('#wall').style.padding = `0 ${side}px`;
    $('#wall')
      .querySelectorAll('canvas')
      .forEach((c) => c.remove());
    const C = [];
    for (let k = 0; k < slides; k++) {
      const c = cv(Math.min(w * d, 900), (Math.min(w * d, 900) * L.shape) / SW);
      c.style.width = w + 'px';
      c.style.height = (w * L.shape) / SW + 'px';
      $('#wall').append(c);
      C.push(c);
    }
    $('#board').scrollLeft = at;
    place();
    const now = Math.round(at / w),
      Q = C.map((c, k) => k).sort((a, b) => Math.abs(a - now) - Math.abs(b - now)),
      next = () => {
        if (mine !== drawing || !Q.length) return;
        const k = Q.shift();
        C[k].getContext('2d').drawImage(slide(k, C[k].width), 0, 0);
        setTimeout(next, 0);
      };
    next();
  } // the slide you look at first, the rest one by one
  dots();
  looks();
}
function dots() {
  $('#dots').textContent =
    L.mode === 'photos'
      ? `${P.length} photos, each in its own shape`
      : `Slide ${clamp(Math.round($('#board').scrollLeft / (bs * SW)) + 1, 1, slides)} of ${slides}` +
        (P.length > 20 && L.mode === 'single' ? '. Only the first 20 fit' : '');
}
function place() {
  const t = sel && items.get(sel.id),
    s = $('#sel');
  s.style.display = t ? 'block' : 'none';
  if (!t) return;
  const f = form(sel, t.w),
    c = $('#wall canvas');
  s.style.left = c.offsetLeft + (t.x - f.W / 2) * bs + 'px';
  s.style.top = c.offsetTop + (t.y - f.H / 2) * bs + 'px';
  s.style.width = f.W * bs + 'px';
  s.style.height = f.H * bs + 'px';
  s.style.transform = `rotate(${t.a}rad)`;
}
// Ready styles. The little pictures are your own photos.
const STYLES = [
  ['Whiteboard', { plan: 'rows', bg: 'white', frame: 'polaroid', dens: 1.5, tilt: 1 }],
  ['Holiday', { plan: 'drop', bg: 'sand', frame: 'print', dens: 1.5, tilt: 2.2 }],
  ['The year', { plan: 'year', bg: 'photo', frame: 'print', dens: 1.5, tilt: 1 }],
  ['Your colours', { plan: 'drop', bg: 'photo', frame: 'print', dens: 1.5, tilt: 1 }],
  ['On the table', { plan: 'drop', bg: 'wood', frame: 'polaroid', dens: 2.2, tilt: 2.2 }],
  ['Album', { plan: 'rows', bg: 'album', frame: 'print', dens: 1.5, tilt: 0 }],
  ['Scrapbook', { plan: 'drop', bg: 'kraft', frame: 'print', dens: 2.2, tilt: 2.2 }],
  ['Pinned up', { plan: 'rows', bg: 'cork', frame: 'polaroid', dens: 2.2, tilt: 2.2 }],
  ['Fireworks', { plan: 'rows', bg: 'fire', frame: 'print', dens: 1.5, tilt: 2.2 }],
  ['Beach', { plan: 'rows', bg: 'beach', frame: 'print', dens: 1.5, tilt: 2.2 }],
  ['Sunset', { plan: 'rows', bg: 'sunset', frame: 'print', dens: 1.5, tilt: 1 }],
  ['Film', { mode: 'single', plan: 'rows', bg: 'film', frame: 'none' }],
  ['Trail map', { plan: 'rows', bg: 'map', frame: 'print', dens: 1.5, tilt: 1 }],
  ['Jungle', { plan: 'rows', bg: 'jungle', frame: 'print', dens: 1.5, tilt: 1 }],
  ['Winter', { plan: 'rows', bg: 'winter', frame: 'polaroid', dens: 2.2, tilt: 1 }],
  ['Christmas', { plan: 'rows', bg: 'xmas', frame: 'polaroid', dens: 1.5, tilt: 1 }],
  ['Confetti', { plan: 'rows', bg: 'party', frame: 'print', dens: 2.2, tilt: 2.2 }],
  ['Night sky', { plan: 'drop', bg: 'night', frame: 'polaroid', dens: 2.2, tilt: 2.2 }],
  ['Blackboard', { plan: 'rows', bg: 'chalk', frame: 'polaroid', dens: 1.5, tilt: 1 }],
  ['Notebook', { plan: 'rows', bg: 'notebook', frame: 'print', dens: 2.2, tilt: 1 }],
  ['Marble', { plan: 'rows', bg: 'marble', frame: 'print', dens: 1.5, tilt: 0 }],
  ['Quiet', { mode: 'single', plan: 'rows', bg: 'plain', color: '#ffffff', frame: 'none' }],
];
let yearTitle = ''; // the year that was filled in by itself; it goes again with another style
const noYear = () => {
  if (L.title && L.title === yearTitle) L.title = '';
  yearTitle = '';
};
function byMonth(go) {
  const y = [...new Set(P.map((p) => monthOf(p).slice(0, 4)).filter(Boolean))].sort();
  if (!L.title && y.length) L.title = yearTitle = y.length > 1 ? `${y[0]} to ${y.at(-1)}` : y[0];
  go();
}
// Draws something with another style, and puts everything back afterwards.
function trying(o, f) {
  const old = [L, items, slides, labels, sel];
  L = { ...L, mode: 'board', ...o };
  delete L.slots;
  items = new Map();
  try {
    layout();
    return f();
  } finally {
    [L, items, slides, labels, sel] = old;
  }
}
const shown = new Map(),
  waitList = [];
let lazy = 0;
function styleTile([name, o]) {
  const key = P.map((p) => p.id + thumbKey(p) + monthOf(p) + (p.whole ?? '')).join() + L.shape + !!L.title,
    on = Object.keys(o).every((k) => L[k] === o[k]) && L.mode === (o.mode || 'board') && !L.slots;
  let c = shown.get(name);
  if (!c) shown.set(name, (c = cv(152, 190)));
  if (c.key !== key) {
    c.key = key;
    waitList.push([c, o, key]);
    if (!lazy) lazy = setTimeout(nextStyle, 60);
  }
  const b = el('button', { className: 'style' + (on ? ' on' : ''), onclick: () => {
    const go = () => {
      Object.assign(L, { mode: 'board' }, o);
      delete L.slots;
      layout();
      saveLook();
      draw();
    };
    if (o.plan === 'year') return byMonth(go);
    noYear();
    go();
  } }, c, el('span', { textContent: name }));
  return b;
}
function nextStyle() {
  lazy = 0;
  const w = waitList.shift();
  if (!w) return;
  const [c, o, key] = w;
  if (c.key === key && P.length && tab === 'look' && !P.some((p) => !p.c))
    trying(o, () => {
      const s = slide(L.plan === 'year' && L.title && slides > 1 ? 1 : 0, 152),
        x = c.getContext('2d');
      x.clearRect(0, 0, c.width, c.height);
      const h = Math.min(s.height, c.height);
      x.drawImage(s, 0, (s.height - h) / 2, s.width, h, 0, (c.height - h) / 2, s.width, h);
    });
  else c.key = '';
  if (waitList.length) lazy = setTimeout(nextStyle, 0);
}
function looks() {
  const ch = (t, on, go) =>
      el('button', { className: 'chip' + (on ? ' on' : ''), textContent: t, onclick: go }),
    lay = (o) => () => {
      Object.assign(L, o);
      delete L.slots;
      layout();
      saveLook();
      draw();
    },
    only = (o) => () => {
      Object.assign(L, o);
      saveLook();
      draw();
    };
  const A = $('#la');
  if (sel) {
    const t = items.get(sel.id),
      go = (f) => () => {
        f();
        draw();
      },
      tx = el('input', { type: 'text', value: sel.text, placeholder: 'Write on it', maxLength: 40 }),
      p = sel;
    tx.oninput = () => {
      p.text = tx.value;
      paint();
    };
    const zs = () => [...items.values()].map((q) => q.z),
      line = (...c) => el('div', { className: 'row' }, ...c);
    const mo = el('select', { className: 'chip', title: 'Month' });
    if (L.plan === 'year') {
      const now = monthOf(p),
        year = now.slice(0, 4) || String(new Date().getFullYear()),
        all = new Set(P.map(monthOf).filter(Boolean));
      MONTHS.forEach((_, i) => all.add(`${year}-${String(i + 1).padStart(2, '0')}`));
      if (!now) mo.append(new Option('No month', ''));
      [...all].sort().forEach((m) => mo.append(new Option(`${MONTHS[m.slice(5) - 1]} ${m.slice(0, 4)}`, m, false, m === now)));
      mo.onchange = () => {
        p.month = mo.value;
        layout();
        draw();
      };
    }
    A.replaceChildren(
      line(
        el('span', {
          className: 'dim',
          textContent: 'One finger anywhere moves it. Two fingers size and turn it. Tap beside it when it’s good.',
        }),
      ),
      line(
        ch('Move the photo in the frame', 0, () => cropPhoto(p)),
        ch(
          'Whole photo',
          whole(p),
          go(() => (p.whole = !whole(p))),
        ),
      ),
      line(
        ch(
          'Bigger',
          0,
          go(() => (t.w = Math.min(1000, t.w * 1.08))),
        ),
        ch(
          'Smaller',
          0,
          go(() => (t.w = Math.max(200, t.w / 1.08))),
        ),
        ch(
          'Straight',
          0,
          go(() => (t.a = 0)),
        ),
        ch(
          'On top',
          0,
          go(() => (t.z = Math.max(...zs()) + 1)),
        ),
        ch(
          'Underneath',
          0,
          go(() => (t.z = Math.min(...zs()) - 1)),
        ),
      ),
      line(
        ...(L.plan === 'year' ? [mo] : []),
        ...(L.frame === 'polaroid' ? [tx] : []),
        ch(
          'Done',
          1,
          go(() => (sel = null)),
        ),
      ),
    );
    return;
  }
  const T = keep.get('mine', []),
    ti = el('input', {
      type: 'text',
      value: L.title,
      placeholder: L.plan === 'year' ? 'Words on the first slide, like “2026”' : 'Words on the board, like “Summer 2027”',
      maxLength: 60,
    });
  ti.onchange = () => {
    L.title = ti.value.trim();
    delete L.slots;
    layout();
    draw();
  };
  const col = el('label', { className: 'chip', textContent: 'Other colour' }),
    ci = el('input', { type: 'color', value: L.color });
  col.append(ci);
  ci.onchange = only({
    get color() {
      return ci.value;
    },
  });
  const row = (n, ...c) =>
      el('div', { className: 'row' }, el('span', { className: 'lab', textContent: n }), ...c),
    brd = L.mode === 'board';
  const plan = (v) => () => {
      if (v !== 'year') noYear();
      lay({ mode: 'board', plan: v })();
    },
    R = [
      row('Style', ...STYLES.map(styleTile)),
      row(
        'How',
        ch('Side by side', brd && L.plan === 'rows', plan('rows')),
        ch('Overlapping', brd && L.plan === 'drop', plan('drop')),
        ch('By month', brd && L.plan === 'year', () => byMonth(plan('year'))),
        ch('One per slide', L.mode === 'single', lay({ mode: 'single' })),
        ch('Only the photos', L.mode === 'photos', lay({ mode: 'photos' })),
      ),
    ];
  if (L.mode !== 'photos') {
    R.push(
      row(
        'Behind',
        ...[
          ['white', 'Whiteboard'],
          ['cork', 'Cork'],
          ['wood', 'Wood'],
          ['sand', 'Sand'],
          ['kraft', 'Brown paper'],
          ['album', 'Black album'],
          ['photo', 'Your colours'],
          ...Object.entries(SCENES).map(([b, s]) => [b, s.name]),
          ['plain', 'Colour'],
        ].map(([b, t]) => ch(t, L.bg === b, only({ bg: b }))),
      ),
    );
    if (L.bg === 'plain')
      R.push(
        row(
          'Colour',
          ...['#ffffff', '#d9e4ee', '#cfe0d2', '#f3d9d5', '#f2e3b3', '#2b3d5b', '#1d1f20'].map((c) => {
            const b = el('button', {
              className: 'sw' + (L.color === c ? ' on' : ''),
              title: c,
              onclick: only({ color: c }),
            });
            b.style.background = c;
            return b;
          }),
          col,
        ),
      );
    R.push(
      row(
        'Frame',
        ...[
          ['polaroid', 'Polaroid'],
          ['print', 'White edge'],
          ['none', 'None'],
        ].map(([b, t]) => ch(t, L.frame === b, lay({ frame: b }))),
      ),
    );
    if (brd)
      R.push(
        row(
          'Photos',
          ...(L.plan === 'year'
            ? []
            : [
                [1, 'Big'],
                [1.5, 'Medium'],
                [2.2, 'Small'],
                [3, 'Many'],
              ]
          ).map(([b, t]) => ch(t, L.dens === b && !L.slots, lay({ dens: b }))),
          ch('Mix them up', 0, () => {
            L.seed++;
            lay({})();
          }),
        ),
        row(
          'Tilt',
          ...[
            [0, 'Straight'],
            [1, 'A little'],
            [2.2, 'A lot'],
          ].map(([b, t]) => ch(t, L.tilt === b, lay({ tilt: b }))),
        ),
      );
    R.push(
      row(
        'Shape',
        ...[
          [1350, 'Tall 4:5'],
          [1440, 'Taller 3:4'],
          [1080, 'Square'],
        ].map(([b, t]) => ch(t, L.shape === b, lay({ shape: b }))),
      ),
    );
    if (brd) R.push(row('Words', ti));
    R.push(
      row(
        'Mine',
        ch('Save this look', 0, () => {
          const n = prompt('Name for this look', 'My look ' + (T.length + 1));
          if (!n) return;
          const q = { ...L, name: n.slice(0, 30), title: '' };
          if (brd && L.plan !== 'year') {
            q.slots = P.map((p) => items.get(p.id))
              .filter(Boolean)
              .map((t) => ({ x: t.x, y: t.y / L.shape, w: t.w, a: t.a }));
            q.slotSlides = slides;
          }
          T.push(q);
          keep.set('mine', T);
          draw();
        }),
        ...T.map((q, i) =>
          ch(q.name, 0, () => {
            const { name, ...o } = q;
            L = { ...LOOK, ...o, title: L.title };
            layout();
            saveLook();
            draw();
          }),
        ),
        ...(T.length
          ? [
              ch('Delete one', 0, () => {
                const n = prompt(
                  'Which look should go? Type its name.\n\n' + T.map((q) => q.name).join('\n'),
                );
                if (n) {
                  keep.set(
                    'mine',
                    T.filter((q) => q.name !== n),
                  );
                  draw();
                }
              }),
            ]
          : []),
      ),
    );
  }
  const y = A.scrollTop,
    xs = [...A.children].map((r) => r.scrollLeft);
  A.replaceChildren(...R);
  A.scrollTop = y;
  if (xs.length === R.length) R.forEach((r, i) => (r.scrollLeft = xs[i]));
}
const saveLook = () => {
  const { title, slots, slotSlides, name, ...o } = L;
  keep.set('look', o);
};
let due = 0;
function paint() {
  if (due) return;
  due = requestAnimationFrame(() => {
    due = 0;
    const w = $('#wall canvas')?.clientWidth,
      C = [...$('#wall').querySelectorAll('canvas')];
    if (!w) return;
    C.forEach((c, k) => {
      const t = sel && items.get(sel.id),
        was = c.near;
      c.near = t && Math.abs(t.x - (k + 0.5) * SW) < SW * 1.2;
      if (t && !c.near && !was) return;
      const n = slide(k, c.width),
        x = c.getContext('2d');
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.drawImage(n, 0, 0);
    });
    place();
  });
}
{
  const b = $('#board'),
    at = new Map();
  let g = null,
    moved = 0,
    last = 0; // for the double tap
  b.addEventListener('scroll', dots);
  b.addEventListener('click', (e) => {
    if (moved) return;
    const was = sel;
    const c = $('#wall canvas').getBoundingClientRect(),
      X = (e.clientX - c.left) / bs,
      Y = (e.clientY - c.top) / bs;
    sel =
      (L.mode === 'board' &&
        P.map((p) => [p, items.get(p.id)])
          .filter((q) => q[1])
          .sort((p, q) => q[1].z - p[1].z)
          .find(([p, t]) => {
            const f = form(p, t.w),
              u = X - t.x,
              v = Y - t.y,
              C = Math.cos(-t.a),
              S = Math.sin(-t.a);
            return Math.abs(u * C - v * S) < f.W / 2 && Math.abs(u * S + v * C) < f.H / 2;
          })?.[0]) ||
      null;
    if (sel && sel === was && Date.now() - last < 350) return cropPhoto(sel); // twice on a photo: move it in its frame
    last = Date.now();
    draw();
  });
  // As long as a photo is chosen, the whole board follows your fingers, not only the photo itself.
  const begin = () => {
    const t = sel && items.get(sel.id);
    g = at.size && t ? { ...hand2(at), t: { ...t }, sx: b.scrollLeft } : null;
  };
  b.addEventListener('pointerdown', (e) => {
    moved = 0;
    if (!sel || at.size > 1) return;
    b.setPointerCapture(e.pointerId);
    at.set(e.pointerId, [e.clientX, e.clientY]);
    begin();
  });
  b.addEventListener('pointermove', (e) => {
    if (!at.has(e.pointerId) || !g) return;
    if (!moved && at.size === 1 && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 7) return;
    moved = 1;
    at.set(e.pointerId, [e.clientX, e.clientY]);
    const n = hand2(at),
      t = items.get(sel.id),
      B = b.getBoundingClientRect();
    if (at.size === 1 && (n.x > B.right - 34 || n.x < B.left + 34))
      b.scrollLeft += n.x < B.left + 34 ? -9 : 9;
    t.x = clamp(g.t.x + (n.x - g.x + b.scrollLeft - g.sx) / bs, 0, slides * SW);
    t.y = clamp(g.t.y + (n.y - g.y) / bs, 0, L.shape);
    if (g.d && n.d) {
      t.w = clamp((g.t.w * n.d) / g.d, 200, 1000);
      t.a = g.t.a + n.r - g.r;
    }
    paint();
  });
  for (const n of ['pointerup', 'pointercancel'])
    b.addEventListener(n, (e) => {
      if (!at.delete(e.pointerId)) return;
      begin();
    });
}

/* ── saving ────────────────────────────────────────────── */
// A saved picture is painted new, dot by dot, so nothing of the old file comes along. This looks inside anyway and leaves only the picture.
async function clean(blob) {
  const b = new Uint8Array(await blob.arrayBuffer()),
    out = [b.subarray(0, 2)];
  let i = 2;
  if (b[0] !== 255 || b[1] !== 216) throw Error('not a JPEG');
  const left = [];
  while (i < b.length) {
    if (b[i] !== 255) throw Error('odd file');
    const m = b[i + 1];
    if (m === 218) {
      out.push(b.subarray(i));
      break;
    }
    const n = 2 + ((b[i + 2] << 8) | b[i + 3]);
    if ((m > 224 && m < 240) || m === 254) left.push(m);
    else out.push(b.subarray(i, i + n));
    i += n;
  }
  return new Blob(out, { type: 'image/jpeg' });
}
let files = [],
  making = 0;
async function save() {
  const me = ++making,
    o = $('#out');
  files.forEach((f) => URL.revokeObjectURL(f.url));
  files = [];
  const busy = P.some((p) => p.state === 'wait'),
    none = P.filter((p) => p.state !== 'wait' && !p.faces.length),
    off = P.filter((p) => p.faces.some((f) => !f.on));
  const N = P.map((p, i) => [p, i + 1]),
    nr = (a) => a.map((p) => P.indexOf(p) + 1).join(', '),
    note = el(
      'div',
      { className: 'note' + (none.length || busy ? ' bad' : '') },
      el('b', { textContent: 'Look at every picture before you post it' }),
    ),
    ul = el('ul');
  if (busy) ul.append(el('li', { textContent: 'The face finder is still busy. Wait a moment.' }));
  if (none.length)
    ul.append(el('li', { textContent: `No face was found in photo ${nr(none)}. Is that right?` }));
  if (off.length) ul.append(
      el('li', {
        textContent: `In photo ${nr(off)} a face shows, because you chose that. If that’s right, you don’t have to do anything.`,
      }),
    );
  ul.append(
    el('li', {
      textContent:
        'Look for: a school or kindergarten name, a house number, a car plate, a mirror, other people’s children.',
    }),
  );
  note.append(ul);
  const pics = el('div', { className: 'pics' }),
    acts = el('div', { className: 'acts pad' });
  acts.style.padding = '0 0 12px';
  o.replaceChildren(note, acts, pics);
  if (busy) return;
  const n = L.mode === 'photos' ? P.length : slides;
  say('Making the pictures…');
  const t0 = Date.now();
  for (let k = 0; k < n; k++) {
    let c;
    if (L.mode === 'photos') {
      const p = P[k];
      c = cv(p.w, p.h);
      drawPhoto(c.getContext('2d'), p, { x: 0, y: 0, w: p.w, h: p.h }, 0, 0, p.w, p.h);
    } else c = slide(k, SW);
    const b = await clean(await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.93)));
    if (me !== making) return;
    const f = new File([b], `picture-${String(k + 1).padStart(2, '0')}.jpg`, {
      type: 'image/jpeg',
      lastModified: 0,
    });
    f.url = URL.createObjectURL(b);
    files.push(f);
    pics.append(el('img', { src: f.url, alt: `Picture ${k + 1}` }));
  }
  step('made', (Date.now() - t0) / 1000);
  const get = el('button', {
    className: 'btn main',
    textContent: n > 1 ? `Save all ${n} to the phone` : 'Save to the phone',
  });
  get.onclick = async () => {
    get.disabled = true;
    for (const f of files) {
      const a = el('a', { href: f.url, download: f.name });
      a.click();
      await new Promise((r) => setTimeout(r, 350));
    }
    get.disabled = false;
    say('Saved in Downloads');
    step('put', files.length);
  };
  acts.append(get);
  if (window.Phone) {
    get.textContent = n > 1 ? `Save all ${n} to the gallery` : 'Save to the gallery';
    let done = null; // in the app: from the last to the first, so the gallery shows them in order
    const put = async () => {
      if (done) return done;
      const u = [],
        now = Date.now();
      for (let i = files.length - 1; i >= 0; i--) {
        say(`Saving ${files.length - i} of ${files.length}`);
        const b = await new Promise((r) => {
          const f = new FileReader();
          f.onload = () => r(f.result.split(',')[1]);
          f.readAsDataURL(files[i]);
        });
        const a = Phone.save(files[i].name, b, now + (files.length - i) * 1000);
        if (!a) {
          say('');
          step('full');
          alert('The phone could not save picture ' + (i + 1) + '. Is it full?');
          return null;
        }
        u[i] = a;
      }
      say('Saved in the gallery');
      step('put', files.length);
      return (done = u);
    };
    get.onclick = async () => {
      get.disabled = true;
      await put();
      get.disabled = false;
    };
    acts.append(
      el('button', {
        className: 'btn',
        textContent: 'Save and share',
        onclick: async (e) => {
          e.target.disabled = true;
          const u = await put();
          e.target.disabled = false;
          if (u) Phone.share(u.join('\n'));
        },
      }),
    );
  } else
    for (let i = 0; i < files.length; i += 10) {
      const s = files.slice(i, i + 10);
      if (navigator.canShare?.({ files: s }))
        acts.append(
          el('button', {
            className: 'btn',
            textContent: files.length > 10 ? `Share ${i + 1} to ${i + s.length}` : 'Share',
            onclick: () => navigator.share({ files: s }).catch(() => {}),
          }),
        );
    }
  acts.after(
    el('p', {
      className: 'dim',
      textContent:
        'Checked: these files hold the picture and nothing else. No place, no date, no phone, no old file name.',
    }),
  );
  say('');
}

/* ── the page ──────────────────────────────────────────── */
const say = (t) => ($('#say').textContent = t);
let tab = 'photos',
  asked = 0;
function draw() {
  if (!asked) {
    asked = 1;
    requestAnimationFrame(() => {
      asked = 0;
      drawNow();
    });
  }
} // many wishes, one drawing
function drawNow() {
  const op = P.filter((p) => !p.c).length;
  if (op && tab !== 'photos' && tab !== 'report') tab = 'photos';
  document.querySelectorAll('section').forEach((s) => s.classList.toggle('on', s.id === tab));
  document.querySelectorAll('nav button').forEach((b) => {
    b.classList.toggle('on', b.dataset.t === tab);
    b.disabled = b.dataset.t !== 'photos' && (!P.length || op > 0);
  });
  const w = P.filter((p) => p.state === 'wait').length;
  say(
    op
      ? `Opening, ${op} to go`
      : w
        ? `Looking for faces, ${w} to go`
        : tab === 'photos' && P.length
          ? `${P.length} photos, ${P.reduce((a, p) => a + p.faces.filter((f) => f.on).length, 0)} faces covered`
          : '',
  );
  if (!P.length && tab !== 'photos' && tab !== 'report') {
    tab = 'photos';
    return drawNow();
  }
  ({ photos: grid, faces, look: board, save, report: reportPage })[tab]();
}
document.querySelectorAll('nav button').forEach(
  (b) =>
    (b.onclick = () => {
      tab = b.dataset.t;
      step(tab);
      sel = null;
      if (tab === 'look' && !items.size) layout();
      draw();
    }),
);
$('#pick').onchange = (e) => {
  add([...e.target.files]);
  e.target.value = '';
};
$('#soft').oninput = (e) => {
  change({ blur: 22 - e.target.value });
  under = null;
  stage();
};
$('#soft').onchange = () => draw();
addEventListener('resize', () => draw());
addEventListener('beforeunload', (e) => {
  if (P.length) e.preventDefault();
});
{
  const o = keep.get('own', null);
  if (o) {
    const i = new Image();
    i.onload = () => {
      own = cv(360, 360);
      own.n = 1;
      own.getContext('2d').drawImage(i, 0, 0, 360, 360);
      draw();
    };
    i.src = o;
  }
}
// The app calls these two: photos shared to it from the gallery, and the back button.
function incoming(from, to) {
  tab = 'photos';
  add(
    Array.from({ length: to - from }, (_, i) => ({
      src: '/in/' + (from + i),
      ...about(from + i),
      name: 'photo ' + (P.length + i + 1),
    })),
  );
} // the app makes them smaller first, HEIC too
if (window.Phone)
  $('#pick').addEventListener('click', (e) => {
    e.preventDefault();
    openLibrary();
  });
function goBack() {
  if (closeTop()) return true;
  if (face && tab === 'faces') {
    face = null;
    draw();
    return true;
  }
  if (sel) {
    sel = null;
    draw();
    return true;
  }
  if (tab === 'photos') return false;
  const T = ['photos', 'faces', 'look', 'save'];
  tab = tab === 'report' ? 'photos' : T[T.indexOf(tab) - 1];
  draw();
  return true;
}
document.fonts?.load('600 40px Caveat', 'Āæø Summer').then(() => draw());
draw();
