// Makes the numbered pictures for the README. Every number has a red outline around what it talks about.
export default async ({ ev, snap, pick, z, pics, fs, OUT }) => {
  await ev(`window.mark = (list) => {
    document.querySelectorAll('.mk').forEach((e) => e.remove());
    list.forEach(([what, pad = 4, corner = 'l'], i) => {
      const r = Array.isArray(what) ? { left: what[0], top: what[1], right: what[0] + what[2], bottom: what[1] + what[3] }
        : (typeof what === 'string' ? document.querySelector(what) : what).getBoundingClientRect();
      const x = Math.max(4, r.left - pad), y = Math.max(4, r.top - pad);
      const w = Math.min(innerWidth - 4, r.right + pad) - x, h = Math.min(innerHeight - 4, r.bottom + pad) - y;
      const box = document.createElement('div'), n = document.createElement('div');
      box.className = n.className = 'mk';
      box.style.cssText = 'position:fixed;z-index:99;pointer-events:none;border:3px solid #d4201f;border-radius:10px;box-sizing:border-box;left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px';
      n.style.cssText = 'position:fixed;z-index:100;width:28px;height:28px;border-radius:50%;background:#d4201f;color:#fff;font:700 17px/28px sans-serif;text-align:center;box-shadow:0 0 0 2px #fff;left:'+Math.min(innerWidth - 32, Math.max(4, (corner === 'r' ? x + w - 14 : x - 12)))+'px;top:'+Math.max(4, y - 13)+'px';
      n.textContent = i + 1;
      document.body.append(box, n);
    });
  };
  window.chip = (t, n = 0) => [...document.querySelectorAll('.chip, .btn, label')].filter((e) => e.textContent.trim() === t)[n];
  window.rowOf = (t) => [...document.querySelectorAll('.lab')].find((e) => e.textContent === t).parentElement;`);
  const shot = async (name, marks) => {
    const bad = await ev(`mark(${marks}); 'ok'`);
    if (bad !== 'ok') console.log(name, bad);
    await z(200);
    await snap(name);
    await ev('mark([])');
  };
  const go = async (n) => {
    await ev(`document.querySelector('nav button[data-t="${n}"]').click()`);
    await z(700);
  };
  await shot('1-start', `[[chip('Choose photos')]]`);
  await pick('#pick', pics);
  for (
    let i = 0;
    i < 100 && (await ev(`P.length<${pics.length}||P.some(p=>p.state==='wait'||p.state==='open')`));
    i++
  )
    await z(250);
  await z(500);
  await shot(
    '2-photos',
    `[['#say', 16], [document.querySelector('#grid').children[1], 2], [document.querySelector('#grid').children[2].querySelector('.x'), 3, 'r'], [chip('Add more photos')]]`,
  );
  await go('faces');
  await shot(
    '3-faces',
    `(() => { const r = document.querySelector('#fc').getBoundingClientRect(), f = P[0].faces[0], k = r.width / P[0].w; return [[[r.left + (f.x - f.r) * k, r.top + (f.y - f.r) * k, 2 * f.r * k, 2 * f.r * k]], ['#strip'], ['#kinds', 2, 'r'], ['#who', 2, 'r']]; })()`,
  );
  // one face shown, the other one blurred
  await ev(
    `P[0].faces[0].on = false; face = P[0].faces[1]; oneFace = true; face.kind = 'blur'; draw(); 'ok'`,
  );
  await z(500);
  await shot(
    '4-blur',
    `(() => { const r = document.querySelector('#fc').getBoundingClientRect(), k = r.width / P[0].w, b = (f) => [r.left + (f.x - f.r) * k, r.top + (f.y - f.r) * k, 2 * f.r * k, 2 * f.r * k]; return [[b(P[0].faces[0])], [b(P[0].faces[1]), 4, 'r'], [chip('Only this one')], ['#soft', 8]]; })()`,
  );
  await ev(
    `P[0].faces.forEach((f) => { f.on = true; f.kind = null; }); face = null; oneFace = false; draw(); 'ok'`,
  );
  await go('look');
  await shot(
    '5-look',
    `[['#board', 0], [rowOf('How'), -2, 'r'], [rowOf('Behind'), -2, 'r'], [rowOf('Frame'), -2, 'r'], [rowOf('Photos'), -2, 'r'], [rowOf('Tilt'), -2, 'r']]`,
  );
  await ev(`sel = P[0]; P[0].text = 'Iowa, 1930'; draw(); 'ok'`);
  await z(500);
  await shot(
    '6-one-photo',
    `[['#sel', 2], [chip('Bigger').parentElement, -2, 'r'], ['#la input[type=text]'], [chip('Done'), 4, 'r']]`,
  );
  await ev(`sel = null; draw(); 'ok'`);
  await go('save');
  await z(3000);
  await shot('7-save', `[['.note', 2], ['.acts .btn'], ['.pics img', 2]]`);
  const out = await ev(
    `Promise.all(files.map((f) => new Promise((r) => { const x = new FileReader(); x.onload = () => r(x.result.split(',')[1]); x.readAsDataURL(f); })))`,
  );
  out.forEach((b, i) => fs.writeFileSync(`${OUT}/slide-${i + 1}.jpg`, Buffer.from(b, 'base64')));
  console.log('slides', out.length);
};
