// More backgrounds. Each one paints slide k of the board. Everything uses the place on the whole board and the
// same dice every time, so a star or a leaf on the edge continues on the next slide.
const across = (k, r, n, room, f) => {
  // n things per slide, each with its own dice; the ones of the neighbours come along when they reach over the edge
  for (let s = k - 1; s <= k + 1; s++) {
    if (s < 0) continue;
    const q = rnd(r + s * 977);
    for (let i = 0; i < n; i++) {
      const u = s * SW + q() * SW,
        v = q() * L.shape,
        a = q(),
        b = q(),
        c = q();
      if (u > k * SW - room && u < (k + 1) * SW + room) f(u, v, a, b, c, i);
    }
  }
};
const falling = (x, X, H, ...stops) => {
  const g = x.createLinearGradient(0, 0, 0, H);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  x.fillStyle = g;
  x.fillRect(X, 0, SW, H);
};
const wave = (x, X, y, big, f, q, step = 20) => {
  for (let u = X - 20; u <= X + SW + 20; u += step)
    x.lineTo(u, y + Math.sin(u * f + q) * big + Math.sin(u * f * 2.3 + q * 3) * big * 0.35);
};
const glow = (x, u, v, R, c, a) => {
  const g = x.createRadialGradient(u, v, 0, u, v, R);
  g.addColorStop(0, c);
  g.addColorStop(1, c.slice(0, 7) + '00');
  x.globalAlpha = a;
  x.fillStyle = g;
  x.fillRect(u - R, v - R, 2 * R, 2 * R);
  x.globalAlpha = 1;
};
const stars = (x, k, n) =>
  across(k, 41, n, 10, (u, v, a, b) => {
    x.globalAlpha = 0.25 + b * 0.75;
    x.fillStyle = a > 0.8 ? '#ffe9c4' : '#ffffff';
    x.beginPath();
    x.arc(u, v, a > 0.96 ? 4 : 0.8 + a * 1.8, 0, 7);
    x.fill();
    x.globalAlpha = 1;
  });
const flake = (x, u, v, R, turn) => {
  x.save();
  x.translate(u, v);
  x.rotate(turn);
  x.lineWidth = Math.max(1.6, R * 0.07);
  x.lineCap = 'round';
  x.beginPath();
  for (let i = 0; i < 6; i++) {
    x.rotate(Math.PI / 3);
    x.moveTo(0, 0);
    x.lineTo(0, -R);
    for (const [at, l] of [
      [0.45, 0.3],
      [0.72, 0.2],
    ]) {
      x.moveTo(-R * l * 0.8, -R * (at + l * 0.75));
      x.lineTo(0, -R * at);
      x.lineTo(R * l * 0.8, -R * (at + l * 0.75));
    }
  }
  x.stroke();
  x.restore();
};
const snow = (x, k, X, H, c) => {
  falling(x, X, H, ...c);
  across(k, 77, 90, 12, (u, v, a, b) => {
    x.globalAlpha = 0.15 + b * 0.5;
    x.fillStyle = '#fff';
    x.beginPath();
    x.arc(u, v, 2 + a * 6, 0, 7);
    x.fill();
  });
  x.strokeStyle = '#fff';
  across(k, 78, 16, 90, (u, v, a, b, t) => {
    x.globalAlpha = 0.2 + b * 0.4;
    flake(x, u, v, 24 + a * 58, t * 3);
  });
  x.globalAlpha = 1;
};

const SCENES = {
  film: {
    name: 'Film',
    light: true,
    paint(x, k, X, H) {
      x.fillStyle = '#141210';
      x.fillRect(X, 0, SW, H);
      x.fillStyle = '#f1ece1';
      for (const y of [30, H - 78])
        for (let u = X + 18; u < X + SW; u += 90) {
          x.beginPath();
          x.roundRect ? x.roundRect(u, y, 54, 48, 11) : x.rect(u, y, 54, 48);
          x.fill();
        }
      x.fillStyle = '#e39a36';
      x.font = '600 26px "Barlow Condensed",sans-serif';
      x.textBaseline = 'middle';
      for (let i = 0; i < 2; i++) {
        x.fillText(`${k * 2 + i + 1}`, X + 60 + i * 540, 100);
        x.fillText(`▸ ${k * 2 + i + 1}A`, X + 330 + i * 540, H - 100);
      }
    },
  },
  beach: {
    name: 'Beach',
    paint(x, k, X, H) {
      x.fillStyle = x.createPattern(paper('sand'), 'repeat');
      x.fillRect(X, 0, SW, H);
      const sea = H * 0.6;
      for (const [dy, c, a] of [
        [-52, '#8f7247', 0.28],
        [-20, '#ffffff', 0.75],
        [4, '#9fdcd6', 1],
        [70, '#5cc0c4', 1],
        [190, '#2f9fb3', 1],
        [350, '#1c7f9d', 1],
      ]) {
        x.globalAlpha = a;
        x.fillStyle = c;
        x.beginPath();
        x.moveTo(X - 20, H + 5);
        wave(x, X, sea + dy, 34 - dy * 0.04, 0.0042, 1 + dy * 0.004);
        x.lineTo(X + SW + 20, H + 5);
        x.fill();
      }
      x.strokeStyle = '#ffffff';
      x.lineCap = 'round';
      across(k, 55, 46, 130, (u, v, a, b) => {
        const y = sea + 90 + v * 0.4;
        if (y > H) return;
        x.globalAlpha = 0.12 + b * 0.25;
        x.lineWidth = 2 + a * 4;
        x.beginPath();
        x.moveTo(u, y);
        x.quadraticCurveTo(u + 25 + a * 30, y - 14, u + 50 + a * 60, y);
        x.stroke();
      });
      x.globalAlpha = 1;
    },
  },
  sunset: {
    name: 'Sunset',
    light: true,
    paint(x, k, X, H) {
      falling(x, X, H, '#2b1d4e', '#6b2f6b', '#c4475d', '#f0803f', '#fdbd59');
      for (let s = k - 1; s <= k + 1; s++) if (s >= 0 && s % 3 === 1) glow(x, s * SW + 700, H * 0.86, 560, '#fff2b0', 0.75);
      const r = rnd(9);
      for (let i = 0; i < 5; i++) {
        x.fillStyle = ['#7a2f5e', '#5f2657', '#46204c', '#30193d', '#1d1129'][i];
        x.globalAlpha = i < 4 ? 0.6 : 1;
        x.beginPath();
        x.moveTo(X - 20, H + 5);
        wave(x, X, H * (0.84 + i * 0.035), 44 - i * 4, 0.003 + r() * 0.002, r() * 7);
        x.lineTo(X + SW + 20, H + 5);
        x.fill();
      }
      x.globalAlpha = 1;
    },
  },
  fire: {
    name: 'Fireworks',
    light: true,
    paint(x, k, X, H) {
      falling(x, X, H, '#060a1f', '#0d1636', '#1c2350');
      stars(x, k, 130);
      const col = ['#ffd166', '#ff5d73', '#5ee0ff', '#b28bff', '#7df0a0', '#ff9f45'];
      x.lineCap = 'round';
      across(k, 95, 5, 330, (u, v, a, b, c, i) => {
        const R = 130 + a * 180,
          n = 22 + Math.round(b * 14),
          one = col[(c * 6) | 0],
          y = 60 + v * 0.86;
        glow(x, u, y, R * 0.9, one, 0.22);
        for (let j = 0; j < n; j++) {
          const t = (j / n) * 6.2832 + c,
            far = R * (0.82 + ((j * 7 + i) % 5) * 0.045),
            dx = Math.cos(t),
            dy = Math.sin(t);
          x.strokeStyle = one;
          x.lineWidth = 4;
          x.globalAlpha = 0.8;
          x.beginPath();
          x.moveTo(u + dx * R * 0.25, y + dy * R * 0.25);
          x.quadraticCurveTo(u + dx * far * 0.7, y + dy * far * 0.7, u + dx * far, y + dy * far + R * 0.1);
          x.stroke();
          x.globalAlpha = 1;
          x.fillStyle = '#fff6d8';
          x.beginPath();
          x.arc(u + dx * far, y + dy * far + R * 0.1, 5, 0, 7);
          x.fill();
        }
      });
    },
  },
  night: {
    name: 'Night sky',
    light: true,
    paint(x, k, X, H) {
      falling(x, X, H, '#0a1030', '#141c48', '#2a2f63');
      across(k, 61, 7, 420, (u, v, a, b) => glow(x, u, H * 0.25 + v * 0.5, 240 + a * 170, b > 0.5 ? '#7c6fd6' : '#4fa3d9', 0.2));
      stars(x, k, 320);
    },
  },
  winter: { name: 'Winter', light: true, paint: (x, k, X, H) => snow(x, k, X, H, ['#1d3f63', '#3a6d95', '#86b0c9']) },
  xmas: { name: 'Christmas', light: true, paint: (x, k, X, H) => snow(x, k, X, H, ['#8c1620', '#6f0f1b', '#4c0a14']) },
  party: {
    name: 'Confetti',
    tape: true,
    paint(x, k, X, H) {
      x.fillStyle = '#fbf7ee';
      x.fillRect(X, 0, SW, H);
      const col = ['#e63946', '#1d6fb8', '#f4b400', '#17935f', '#8a3ab9', '#f2711c'];
      across(k, 33, 150, 40, (u, v, a, b, c, i) => {
        x.save();
        x.translate(u, v);
        x.rotate(a * 6.3);
        x.fillStyle = x.strokeStyle = col[(b * 6) | 0];
        if (i % 3 === 0) x.fillRect(-13, -6, 26, 12);
        else if (i % 3 === 1) {
          x.beginPath();
          x.arc(0, 0, 5 + c * 6, 0, 7);
          x.fill();
        } else {
          x.lineWidth = 6;
          x.lineCap = 'round';
          x.beginPath();
          x.moveTo(-22, 0);
          x.bezierCurveTo(-10, -20, 6, 20, 22, 0);
          x.stroke();
        }
        x.restore();
      });
    },
  },
  chalk: {
    name: 'Blackboard',
    light: true,
    pins: true,
    paint(x, k, X, H, W) {
      x.fillStyle = '#26392f';
      x.fillRect(X, 0, SW, H);
      x.lineCap = 'round';
      x.strokeStyle = '#e8f0e6';
      across(k, 12, 15, 620, (u, v, a, b) => {
        x.globalAlpha = 0.018 + b * 0.03;
        x.lineWidth = 40 + a * 90;
        x.beginPath();
        x.moveTo(u - 260, v);
        x.quadraticCurveTo(u, v - 70 + b * 140, u + 260, v + 20);
        x.stroke();
      });
      x.globalAlpha = 1;
      const wood = (a, b, w, h, down) => {
        const g = down ? x.createLinearGradient(0, b, 0, b + h) : x.createLinearGradient(a, 0, a + w, 0);
        g.addColorStop(0, '#a8763f');
        g.addColorStop(0.5, '#c08d52');
        g.addColorStop(1, '#7d5429');
        x.fillStyle = g;
        x.fillRect(a, b, w, h);
      };
      wood(X, 0, SW, 30, true);
      wood(X, H - 38, SW, 38, true);
      wood(0, 0, 30, H);
      wood(W - 30, 0, 30, H);
    },
  },
  notebook: {
    name: 'Notebook',
    tape: true,
    paint(x, k, X, H) {
      x.fillStyle = '#f8f6ef';
      x.fillRect(X, 0, SW, H);
      x.fillStyle = '#7fa3c9';
      x.globalAlpha = 0.45;
      for (let u = X; u < X + SW; u += 45) x.fillRect(u, 0, 2, H);
      for (let v = 40; v < H; v += 45) x.fillRect(X, v, SW, 2);
      x.globalAlpha = 1;
      x.fillStyle = '#d5525a';
      x.fillRect(X, 128, SW, 4);
      x.fillStyle = '#00000014';
      if (k) x.fillRect(X, 0, 5, H); // the fold between two pages
    },
  },
  marble: {
    name: 'Marble',
    tape: true,
    paint(x, k, X, H) {
      x.fillStyle = '#eeedeb';
      x.fillRect(X, 0, SW, H);
      across(k, 19, 8, 430, (u, v, a, b) => glow(x, u, v, 200 + a * 220, b > 0.5 ? '#c9c8c8' : '#ffffff', 0.5));
      const r = rnd(14);
      for (let i = 0; i < 13; i++) {
        const c = i * 320 - 900,
          lean = 0.5 + r() * 0.5,
          q = r() * 7,
          thick = 1.5 + r() * 6,
          a = 0.12 + r() * 0.3;
        // the pattern comes back every four slides
        for (let s = Math.floor(k / 4) * 4160 - 4160; s <= X + SW; s += 4160)
          for (const [w, o] of [
            [thick * 5, a * 0.2],
            [thick, a],
          ]) {
            x.strokeStyle = '#70706f';
            x.lineWidth = w;
            x.globalAlpha = o;
            x.beginPath();
            for (let v = -20; v <= H + 20; v += 24) x.lineTo(s + c + v * lean + Math.sin(v * 0.011 + q) * 46 + Math.sin(v * 0.037 + q * 2) * 15, v);
            x.stroke();
          }
      }
      x.globalAlpha = 1;
    },
  },
  jungle: {
    name: 'Jungle',
    light: true,
    paint(x, k, X, H) {
      falling(x, X, H, '#0f2a1f', '#143a2a', '#0c241b');
      across(k, 27, 46, 300, (u, v, a, b, c) => {
        const R = 130 + a * 170;
        x.save();
        x.translate(u, v);
        x.rotate(c * 6.3);
        x.fillStyle = ['#1f5a3c', '#2b7048', '#17492f', '#3c8a55', '#235f4a'][(b * 5) | 0];
        x.shadowColor = '#0006';
        x.shadowBlur = 12;
        x.beginPath();
        x.moveTo(0, 0);
        x.bezierCurveTo(R * 0.3, -R * 0.42, R * 0.8, -R * 0.3, R, 0);
        x.bezierCurveTo(R * 0.8, R * 0.3, R * 0.3, R * 0.42, 0, 0);
        x.fill();
        x.shadowColor = '#0000';
        x.strokeStyle = '#ffffff22';
        x.lineWidth = 3;
        x.beginPath();
        x.moveTo(0, 0);
        x.lineTo(R * 0.96, 0);
        for (let j = 1; j < 6; j++)
          for (const z of [-1, 1]) {
            x.moveTo((R * j) / 7, 0);
            x.lineTo((R * j) / 7 + R * 0.14, z * R * 0.17);
          }
        x.stroke();
        x.restore();
      });
    },
  },
  map: {
    name: 'Trail map',
    tape: true,
    paint(x, k, X, H) {
      x.fillStyle = '#e4e6cf';
      x.fillRect(X, 0, SW, H);
      across(k, 71, 3, 640, (u, v, a, b, c, i) => {
        const q = c * 7,
          ring = (R) => {
            x.beginPath();
            for (let t = 0; t <= 6.3; t += 0.1) {
              const m = R * (1 + Math.sin(t * 2 + q) * 0.16 + Math.sin(t * 3 + q * 2) * 0.09);
              x.lineTo(u + Math.cos(t) * m * 1.25, v + Math.sin(t) * m);
            }
            x.closePath();
          };
        x.fillStyle = i ? '#bcd0a0' : '#a9cfe0';
        x.globalAlpha = 0.55;
        ring(i ? 330 : 190);
        x.fill();
        x.strokeStyle = i ? '#a07a45' : '#4c8fb0';
        for (let j = 1; j < (i ? 10 : 4); j++) {
          x.lineWidth = j % 5 ? 2.5 : 5;
          x.globalAlpha = 0.45;
          ring(j * (i ? 40 : 48));
          x.stroke();
        }
      });
      x.globalAlpha = 0.85;
      x.strokeStyle = '#cf3b2e';
      x.lineWidth = 9;
      x.lineCap = 'round';
      x.setLineDash([30, 24]);
      x.lineDashOffset = 0;
      x.beginPath();
      // always from the very start, so the dashes meet on the edge of a slide
      for (let u = 0; u <= X + SW + 40; u += 20) x.lineTo(u, H * 0.5 + Math.sin(u * 0.0035) * H * 0.2 + Math.sin(u * 0.009) * 60);
      x.stroke();
      x.setLineDash([]);
      x.globalAlpha = 1;
    },
  },
};
