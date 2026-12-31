// Fingers: choose a cover, move and size it from anywhere, blur one or all, order, crop, board, months, own look.
export default async ({ ev, snap, pick, touch, tap, z, pics, c }) => {
  let bad = 0;
  const go = async (n) => {
      await ev(`document.querySelector('nav button[data-t="${n}"]').click()`);
      await z(400);
    },
    is = async (n, x, want = true) => {
      const g = await ev(x),
        ok = typeof want === 'function' ? want(g) : JSON.stringify(g) === JSON.stringify(want);
      if (!ok) bad++;
      console.log((ok ? 'ok   ' : 'BAD  ') + n + (ok ? '' : ': ' + JSON.stringify(g)));
    },
    press = async (t) => {
      const r = await ev(
        `(()=>{const b=[...document.querySelectorAll('section.on .chip, .over:not([hidden]) .chip, .over:not([hidden]) .btn')].find(b=>b.textContent.trim().startsWith('${t}'));if(!b)return 'NO CHIP ${t}';b.click();return 1})()`,
      );
      if (r !== 1) {
        bad++;
        console.log(r);
      }
      await z(250);
    },
    drag = async (from, by, n = 6) => {
      await touch('touchStart', ...from);
      for (let i = 1; i <= n; i++) {
        await touch('touchMove', ...from.map(([x, y], k) => [x + (by[k][0] * i) / n, y + (by[k][1] * i) / n]));
        await z(25);
      }
      await touch('touchEnd');
      await z(250);
    };
  await pick('#pick', pics.slice(0, 6));
  for (let i = 0; i < 60 && (await ev(`P.length<6||P.some(p=>p.state==='wait'||p.state==='open')`)); i++)
    await z(250);

  // order, and a tap shows it big
  const mid = async (i) =>
    ev(
      `(()=>{const b=document.querySelectorAll('.th')[${i}].getBoundingClientRect();return [b.left+b.width/2-20,b.top+b.height/2+10]})()`,
    );
  const a = await mid(0),
    b = await mid(4);
  await touch('touchStart', a);
  await z(350);
  for (let i = 1; i <= 8; i++) {
    await touch('touchMove', [a[0] + ((b[0] - a[0] + 45) * i) / 8, a[1] + ((b[1] - a[1]) * i) / 8]);
    await z(30);
  }
  await touch('touchEnd');
  await z(400);
  await is('photo 1 dragged behind 5', `P.map(p=>p.id).join(' ')`, '2 3 4 5 1 6');
  await is('nothing big after dragging', `$('#view').hidden`);
  await ev(`P.sort((a,b)=>a.id-b.id);draw()`);
  await z(200);
  await tap(...(await mid(1)));
  await is('a tap shows photo 2 big', `[$('#view').hidden, vw&&vw.i]`, [false, 1]);
  await drag([[300, 400]], [[-160, 0]]);
  await is('swipe to photo 3', 'vw.i', 2);
  await drag([[150, 400], [230, 400]], [[-60, 0], [60, 0]]);
  await is('two fingers zoom in', 'vw.z', (v) => v > 1.8);
  await drag([[300, 400]], [[-90, 0]]);
  await is('one finger looks around, no swipe', 'vw.i', 2);
  await snap('f-big');
  await is('back closes it', `[goBack(), $('#view').hidden, tab]`, [true, true, 'photos']);

  // covers
  await go('faces');
  const at = (x, y) =>
      ev(`(()=>{const b=$('#fc').getBoundingClientRect();return [b.left+${x}*fk,b.top+${y}*fk]})()`),
    on = async (i) => at(await ev(`cur.faces[${i}].x`), await ev(`cur.faces[${i}].y`)),
    n = await ev('cur.faces.length');
  await ev('window.f0 = cur.faces[0]');
  await tap(...(await on(0)));
  await is('a tap chooses, and leaves it covered', '[face===f0, f0.on]', [true, true]);
  await ev('window.was = {...f0}');
  const low = await ev(`$('#stage').getBoundingClientRect().bottom`);
  await drag([[60, low - 60]], [[60, 30]]); // far away from the face
  await is('one finger anywhere moves it', '[Math.round((f0.x-was.x)*fk), Math.round((f0.y-was.y)*fk)]', [60, 30]);
  await drag([[100, low - 80], [160, low - 80]], [[-30, 0], [30, 0]]);
  await is('two fingers anywhere size it', 'f0.r/was.r', (v) => v > 1.8 && v < 2.2);
  await drag([[100, low - 80], [200, low - 80]], [[0, 40], [0, -40]]);
  await is('and turn it', 'f0.a', (v) => v < -0.5);
  await snap('f-chosen');
  await press('Shown');
  await is('Shown', 'f0.on', false);
  await press('Covered');
  await press('Blur');
  await is('only this one is blurred', `cur.faces.map(f=>kindOf(cur,f)).filter(k=>k==='blur').length`, 1);
  await go('faces');
  await ev(`face=null;cur=P[1];draw()`);
  await z(300);
  await press('🦊');
  await is('next photo, all foxes, the blurred one stays', `[cover.kind, kindOf(P[0],f0)]`, ['🦊', 'blur']);
  await press('This photo');
  await press('⭐');
  await is('one photo stars, the rest foxes', `[kindOf(P[1],P[1].faces[0]), kindOf(P[3],P[3].faces[0])]`, ['⭐', '🦊']);
  await press('All photos');
  await press('🐸');
  await is('what I set myself stays', `[kindOf(P[1],P[1].faces[0]), kindOf(P[0],f0), kindOf(P[3])]`, ['⭐', 'blur', '🐸']);
  await snap('f-scope');
  await press('Also the');
  await is('unless I say so', `P.flatMap(p=>p.faces.map(f=>kindOf(p,f))).every(k=>k==='🐸')`);
  await ev(`cur=P[0];face=null;draw()`);
  await z(300);
  await tap(...(await at(120, 40)));
  await is('a tap on nothing covers that spot', '[cur.faces.length, face===cur.faces.at(-1)]', [n + 1, true]);
  await tap(...(await at(15, 15)));
  await is('a tap beside it: done, no new one', '[cur.faces.length, face]', [n + 1, null]);
  await tap(...(await at(120, 40)));
  await press('Take away');
  await is('taken away', 'cur.faces.length', n);
  await press('Blur');
  await ev(`$('#soft').value=6;$('#soft').oninput({target:$('#soft')});$('#soft').onchange()`);
  await z(300);
  await is('strength', 'cover.blur', 16);
  await snap('f-soft');
  await pick('#kinds input[type=file]', [pics[4]]);
  await z(600);
  await is('own picture', 'cover.kind', 'own');
  await press('🐻');

  // the board
  await go('look');
  const T = () =>
    ev(
      `(()=>{const c=$('#wall canvas').getBoundingClientRect(),t=items.get(P[0].id);return [c.left+t.x*bs,c.top+t.y*bs,t.x,t.y,t.w,t.a]})()`,
    );
  await ev(`$('#board').scrollLeft=0;0`);
  await z(300);
  let m = await T();
  await tap(Math.min(360, Math.max(30, m[0])), m[1]);
  await is('a tap chooses a photo', '!!sel');
  await ev('sel=P[0];draw()');
  await z(300);
  m = await T();
  await drag([[300, 140]], [[-40, 50]]);
  let q = await T();
  await is('one finger anywhere on the board moves it', `[${q[2] - m[2]}*bs, ${q[3] - m[3]}*bs].map(Math.round)`, [-40, 50]);
  await drag([[200, 150], [260, 150]], [[-25, -20], [25, 20]]);
  const w = await T();
  await is('two fingers size and turn it', `[${w[4] / q[4]}, ${w[5] - q[5]}]`, ([k, t]) => k > 1.3 && t > 0.2);
  await snap('l-sel');
  await press('Move the photo in the frame');
  await ev('window.s0 = {...vw.s}');
  await snap('c-0');
  await drag([[180, 400], [220, 400]], [[-40, 0], [40, 0]]);
  await is('crop: closer', 'vw.s.w/s0.w', (v) => v < 0.45);
  await ev('window.s1 = {...vw.s}');
  await drag([[200, 400]], [[-50, 0]]);
  await is('crop: the photo follows the finger', 'Math.round((vw.s.x-s1.x)*vw.k)', 50);
  await drag([[200, 400]], [[900, 900]]);
  await is('crop: never past the edge', '[vw.s.x, vw.s.y].map(Math.round)', [0, 0]);
  await snap('c-1');
  await ev('window.cr = {...P[0].crop}');
  await press('Done');
  await is('the board uses it', `(()=>{const s=pic(P[0],form(P[0],500));return [Math.round(s.x),Math.round(s.y),P[0].crop.z===cr.z]})()`, [0, 0, true]);
  await ev('P[0].whole=false;draw()');
  await z(200);
  await press('Whole photo');
  await is('whole photo: nothing cut off', `(()=>{const s=pic(P[2],form(P[2],500)),p=P[0];p.crop=null;const f=form(p,500),t=pic(p,f);return whole(p)&&Math.abs(t.w-p.w)<2&&Math.abs(t.h-p.h)<2})()`);
  await press('Done');
  await is('no head is cut off by itself', `P.every(p=>{const f=form(p,500),s=pic(p,f),b=heads(p);return !b||f.pw/f.ph>2||(b.x>=s.x-3&&b.y>=s.y-3&&b.x+b.w<=s.x+s.w+s.w*.03&&b.y+b.h<=s.y+s.h+s.h*.03)})`);
  await ev(`(()=>{const i=$('#la input[type=text]');i.value='Ālesund, brød og kaffe';i.onchange()})()`);
  await z(500);
  await snap('l-title');
  await press('Save this look');
  await is('own look saved', `keep.get('mine',[]).map(q=>q.name+' '+q.slots.length).join()`, 'Beach look 6');
  await ev(`window.w0=Math.round(items.get(P[0].id).w);delete L.slots;layout();draw()`);
  await press('Beach look');
  await is('own look back', `Math.round(items.get(P[0].id).w)===w0`);
  await ev(`P.forEach((p,i)=>p.month=['2026-01','2026-01','2026-03','2026-03','2026-12',''][i]);P[5].date=0;L.title='';draw()`);
  await press('By month');
  await is('by month', `labels.map(l=>l.t)`, ['January', 'March', 'December']);
  await is('the year is the first slide', `[L.title, slides]`, ['2026', 5]);
  await is('photos lie on the slide of their month', `P.map(p=>Math.floor(items.get(p.id).x/SW))`, [1, 1, 2, 2, 3, 4]);
  await is('no photo over a month name', `[...items.values()].every((t,i)=>t.y-form(P.find(p=>items.get(p.id)===t),t.w).H/2>150||!monthOf(P.find(p=>items.get(p.id)===t)))`);
  await snap('l-year');
  await press('Overlapping');
  await press('Many');
  await press('One per slide');
  await press('Only the photos');
  await press('Side by side');
  await press('Square');
  await snap('l-many');
  await c('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await z(300);
  await snap('dark');
  await go('save');
  for (let i = 0; i < 60 && (await ev('files.length<slides')); i++) await z(200);
  await is('pictures made', 'files.length===slides');
  await snap('save');
  console.log(bad ? bad + ' WRONG' : 'all good');
};
