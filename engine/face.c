// Finds faces: the YuNet network (OpenCV Zoo, MIT license) written out by hand, for the browser. Works on one
// 640x640 picture. Weights come from weights.py in exactly the order they are read here.
#include <wasm_simd128.h>
#define S 640
typedef float f;
typedef v128_t v;
extern unsigned char __heap_base;
static f *mem, *W, *w;
static int used;
static f* room(int n) {
  f* p = mem + used;
  used += (n + 3) & ~3;
  return p;
}
__attribute__((export_name("weights"))) f* weights(int n) {
  if (!W) {
    unsigned long a = ((unsigned long)&__heap_base + 15) & ~15ul;
    W = (f*)a;
    mem = W + ((n + 3) & ~3);
    unsigned long need = (unsigned long)mem + 40u * 1024 * 1024 * 2;
    long have = __builtin_wasm_memory_size(0) * 65536l;
    if ((long)need > have) __builtin_wasm_memory_grow(0, (need - have + 65535) / 65536);
  }
  return W;
}
__attribute__((export_name("input"))) unsigned char* input(void) {
  return (unsigned char*)(mem + 1024);
}  // RGBA, S x S
static void clear(f* p, int n) {
  for (int i = 0; i < n; i++) p[i] = 0;
}

// 1x1 convolution, then a 3x3 one per channel (zero border). ci, co are multiples of 4 (the heads are
// padded).
static f* unit(const f* in, int n, int ci, int co, int relu, f* out) {
  int back = used, W2 = n + 2;
  f* t = room(W2 * W2 * co);
  clear(t, W2 * co);
  clear(t + (n + 1) * W2 * co, W2 * co);
  const f* k = w;
  w += ci * co;
  const f* b = w;
  w += co;
  const f* d = w;
  w += 9 * co;
  const f* e = w;
  w += co;
  int q = co / 4;
  for (int y = 0; y < n; y++) {
    f* o = t + (y + 1) * W2 * co;
    clear(o, co);
    clear(o + (n + 1) * co, co);
    o += co;
    for (int x = 0; x < n; x++, in += ci, o += co) {
      v a[16];
      for (int j = 0; j < q; j++) a[j] = wasm_v128_load(b + 4 * j);
      const f* kk = k;
      for (int i = 0; i < ci; i++, kk += co) {
        if (in[i] == 0) continue;
        v s = wasm_f32x4_splat(in[i]);
        for (int j = 0; j < q; j++)
          a[j] = wasm_f32x4_add(a[j], wasm_f32x4_mul(s, wasm_v128_load(kk + 4 * j)));
      }
      for (int j = 0; j < q; j++) wasm_v128_store(o + 4 * j, a[j]);
    }
  }
  v z = wasm_f32x4_splat(relu ? 0.f : -1e30f);
  f* o = out;
  for (int y = 0; y < n; y++)
    for (int x = 0; x < n; x++, o += co) {
      const f* c = t + ((y * W2) + x) * co;
      for (int j = 0; j < co; j += 4) {
        v a = wasm_v128_load(e + j);
        for (int r = 0; r < 3; r++)
          for (int s = 0; s < 3; s++)
            a = wasm_f32x4_add(a, wasm_f32x4_mul(wasm_v128_load(c + (r * W2 + s) * co + j),
                                                 wasm_v128_load(d + (r * 3 + s) * co + j)));
        wasm_v128_store(o + j, wasm_f32x4_max(a, z));
      }
    }
  used = back;
  return out;
}
static f* pool(const f* in, int n, int c, f* out) {
  f* o = out;
  for (int y = 0; y < n; y += 2)
    for (int x = 0; x < n; x += 2) {
      const f* p = in + (y * n + x) * c;
      for (int j = 0; j < c; j += 4, o += 4)
        wasm_v128_store(o, wasm_f32x4_max(wasm_f32x4_max(wasm_v128_load(p + j), wasm_v128_load(p + c + j)),
                                          wasm_f32x4_max(wasm_v128_load(p + n * c + j),
                                                         wasm_v128_load(p + (n + 1) * c + j))));
    }
  return out;
}
static void addup(f* a, const f* small, int n, int c) {
  for (int y = 0; y < n; y++)
    for (int x = 0; x < n; x++) {
      const f* s = small + ((y / 2) * (n / 2) + x / 2) * c;
      for (int j = 0; j < c; j++) *a++ += s[j];
    }
}

__attribute__((export_name("run"))) f* run(void) {
  const unsigned char* px = input();
  used = 1024 + S * S;
  w = W;
  int n = S / 2;
  f *a = room(n * n * 16), *b = room(n * n * 16);
  // first layer: 3x3, step 2, from blue-green-red
  const f* k = w;
  w += 27 * 16;
  const f* bias = w;
  w += 16;
  f* o = a;
  for (int y = 0; y < S; y += 2)
    for (int x = 0; x < S; x += 2, o += 16) {
      v r[4];
      for (int j = 0; j < 4; j++) r[j] = wasm_v128_load(bias + 4 * j);
      for (int i = 0; i < 3; i++)
        for (int l = 0; l < 3; l++) {
          int yy = y + i - 1, xx = x + l - 1;
          if (yy < 0 || xx < 0 || yy >= S || xx >= S) continue;
          const unsigned char* p = px + (yy * S + xx) * 4;
          const f* kk = k + (i * 3 + l) * 48;
          for (int c = 0; c < 3; c++) {
            v s = wasm_f32x4_splat((f)p[2 - c]);
            for (int j = 0; j < 4; j++)
              r[j] = wasm_f32x4_add(r[j], wasm_f32x4_mul(s, wasm_v128_load(kk + c * 16 + 4 * j)));
          }
        }
      for (int j = 0; j < 4; j++) wasm_v128_store(o + 4 * j, wasm_f32x4_max(r[j], wasm_f32x4_splat(0)));
    }
  unit(a, n, 16, 16, 1, b);
  pool(b, n, 16, a);
  n /= 2;  // 160
  f *c = room(n * n * 64), *d = room(n * n * 64);
  unit(a, n, 16, 16, 1, c);
  unit(c, n, 16, 32, 1, d);
  unit(d, n, 32, 32, 1, c);
  unit(c, n, 32, 64, 1, d);
  pool(d, n, 64, c);
  n /= 2;  // 80
  f* p8 = room(n * n * 64);
  unit(c, n, 64, 64, 1, d);
  unit(d, n, 64, 64, 1, p8);
  pool(p8, n, 64, c);
  n /= 2;
  f* p16 = room(n * n * 64);
  unit(c, n, 64, 64, 1, d);
  unit(d, n, 64, 64, 1, p16);
  pool(p16, n, 64, c);
  n /= 2;
  f* p32 = room(n * n * 64);
  unit(c, n, 64, 64, 1, d);
  unit(d, n, 64, 64, 1, p32);
  unit(p32, 20, 64, 64, 1, c);
  f* q32 = room(20 * 20 * 64);
  for (int i = 0; i < 20 * 20 * 64; i++) q32[i] = c[i];
  addup(p16, q32, 40, 64);
  unit(p16, 40, 64, 64, 1, c);
  f* q16 = room(40 * 40 * 64);
  for (int i = 0; i < 40 * 40 * 64; i++) q16[i] = c[i];
  addup(p8, q16, 80, 64);
  f* q8 = room(80 * 80 * 64);
  unit(p8, 80, 64, 64, 1, q8);
  f *out = room((6400 + 1600 + 400) * 12), *u = out;
  const f* in[3] = {q8, q16, q32};
  for (int l = 0; l < 3; l++) {
    int m = 80 >> l;
    for (int h = 0; h < 3; h++, u += m * m * 4) unit(in[l], m, 64, 4, 0, u);
  }  // face?, object?, box
  return out;
}
