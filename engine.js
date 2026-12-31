// Runs apart from the page, so nothing stutters. Gets 640x640 pictures, gives back boxes.
const SIZE = 640;
async function start(wasm, weights) {
  const m = (await WebAssembly.instantiate(wasm)).instance.exports,
    n = weights.byteLength / 4,
    p = m.weights(n);
  new Float32Array(m.memory.buffer, p, n).set(new Float32Array(weights));
  return (rgba, min) => {
    new Uint8Array(m.memory.buffer, m.input(), SIZE * SIZE * 4).set(rgba);
    const o = new Float32Array(m.memory.buffer, m.run(), 8400 * 12),
      sg = (x) => 1 / (1 + Math.exp(-x)),
      hits = [];
    let at = 0;
    for (const st of [8, 16, 32]) {
      const w = SIZE / st,
        c = w * w;
      for (let i = 0; i < c; i++) {
        const s = Math.sqrt(sg(o[at + i * 4]) * sg(o[at + c * 4 + i * 4]));
        if (s < min) continue;
        const b = at + c * 8 + i * 4,
          bw = Math.exp(o[b + 2]) * st,
          bh = Math.exp(o[b + 3]) * st;
        hits.push([((i % w) + o[b]) * st - bw / 2, (((i / w) | 0) + o[b + 1]) * st - bh / 2, bw, bh, s]);
      }
      at += c * 12;
    }
    return hits;
  };
}
// One face, one box: the surest first, the ones on top of it go.
function sift(b) {
  b.sort((p, q) => q[4] - p[4]);
  const keep = [];
  for (const a of b)
    if (
      !keep.some((k) => {
        const w = Math.min(a[0] + a[2], k[0] + k[2]) - Math.max(a[0], k[0]),
          h = Math.min(a[1] + a[3], k[1] + k[3]) - Math.max(a[1], k[1]);
        return w > 0 && h > 0 && w * h > 0.4 * Math.min(a[2] * a[3], k[2] * k[3]);
      })
    )
      keep.push(a);
  return keep;
}
// The views of a photo that are looked at: whole, on both sides, and four overlapping parts for small faces.
function views(w, h) {
  const v = [
    { x: 0, y: 0, w, h, t: 0, min: 0.6 },
    { x: 0, y: 0, w, h, t: 1, min: 0.82 },
    { x: 0, y: 0, w, h, t: 3, min: 0.82 },
  ];
  if (Math.max(w, h) > 900)
    for (const y of [0, 0.4])
      for (const x of [0, 0.4]) v.push({ x: x * w, y: y * h, w: 0.6 * w, h: 0.6 * h, t: 0, min: 0.72 });
  return v;
}
function back(v, [x, y, w, h, s]) {
  const k = SIZE / Math.max(v.w, v.h);
  x /= k;
  y /= k;
  w /= k;
  h /= k; // from the 640 view to the photo; t = quarter turns
  if (v.t === 1) [x, y, w, h] = [y, v.h - x - w, h, w];
  if (v.t === 3) [x, y, w, h] = [v.w - y - h, x, h, w];
  return [x + v.x, y + v.y, w, h, s];
}
// The day the photo was taken, out of the hidden details. Only used to sort by month; it never gets into a saved picture.
function taken(b) {
  try {
    const v = new DataView(b);
    if (v.getUint16(0) !== 0xffd8) return 0;
    for (let i = 2; i + 12 < v.byteLength; ) {
      const m = v.getUint16(i);
      if (m === 0xffda) return 0;
      if (m === 0xffe1 && v.getUint32(i + 4) === 0x45786966) {
        const t = i + 10,
          le = v.getUint16(t) === 0x4949,
          u2 = (o) => v.getUint16(t + o, le),
          u4 = (o) => v.getUint32(t + o, le),
          find = (d, tag) => {
            for (let n = u2(d), k = 0; k < n; k++) if (u2(d + 2 + k * 12) === tag) return u4(d + 10 + k * 12);
            return 0;
          },
          ex = find(u4(4), 0x8769),
          at = ex && (find(ex, 0x9003) || find(ex, 0x9004));
        if (!at) return 0;
        const s = String.fromCharCode(...new Uint8Array(b, t + at, 19)).match(/\d+/g).map(Number);
        return s[0] > 1900 ? new Date(s[0], s[1] - 1, s[2], s[3], s[4], s[5]).getTime() || 0 : 0;
      }
      i += 2 + v.getUint16(i + 2);
    }
  } catch {} // a photo without a day is fine
  return 0;
}
// Everything heavy happens here: opening the photo, making it smaller, looking for faces. The page only gets the result.
function look(go, big) {
  const w = big.width,
    h = big.height,
    c = new OffscreenCanvas(SIZE, SIZE),
    x = c.getContext('2d', { willReadFrequently: true });
  let all = [];
  for (const v of views(w, h)) {
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, SIZE, SIZE);
    const k = SIZE / Math.max(v.w, v.h);
    x.imageSmoothingQuality = 'high';
    x.scale(k, k);
    if (v.t === 1) {
      x.translate(v.h, 0);
      x.rotate(Math.PI / 2);
    }
    if (v.t === 3) {
      x.translate(0, v.w);
      x.rotate(-Math.PI / 2);
    }
    x.drawImage(big, v.x, v.y, v.w, v.h, 0, 0, v.w, v.h);
    all = all.concat(go(x.getImageData(0, 0, SIZE, SIZE).data, v.min).map((b) => back(v, b)));
  }
  return sift(all).filter((b) => Math.max(b[2], b[3]) > 12);
}
function shrink(img, side) {
  const k = Math.min(1, side / Math.max(img.width, img.height)),
    c = new OffscreenCanvas(Math.max(1, Math.round(img.width * k)), Math.max(1, Math.round(img.height * k))),
    x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#fff';
  x.fillRect(0, 0, c.width, c.height);
  x.imageSmoothingQuality = 'high';
  x.drawImage(img, 0, 0, c.width, c.height);
  return c;
}
if (typeof document === 'undefined' && typeof self !== 'undefined') {
  let go, dead;
  self.onmessage = async ({ data: d }) => {
    if (d.wasm) {
      try {
        go = await start(d.wasm, d.weights);
      } catch (e) {
        dead = String(e);
      }
      return postMessage({ ready: 1 });
    }
    let big;
    try {
      const date = taken(await d.file.slice(0, 262144).arrayBuffer());
      const img = await createImageBitmap(d.file);
      big = shrink(img, d.side);
      img.close();
      const small = shrink(big, 420),
        a = await createImageBitmap(big),
        b = await createImageBitmap(small);
      postMessage({ id: d.id, c: a, s: b, date }, [a, b]);
    } catch (e) {
      return postMessage({ id: d.id, bad: String(e) });
    }
    try {
      if (dead) throw dead;
      postMessage({ id: d.id, hits: look(go, big) });
    } catch (e) {
      postMessage({ id: d.id, failed: String(e) });
    }
  };
}
