// Fingers: switch a face, cover one by hand, move and size it, blur, order, board, words, own look.
export default async ({ ev, snap, pick, touch, tap, z, pics, c }) => {
  const go = async (n) => {
      await ev(`document.querySelector('nav button[data-t="${n}"]').click()`);
      await z(400);
    },
    T = async (n, x) => console.log(n + ':', await ev(x)),
    chip = async (t) => {
      const r = await ev(
        `(()=>{const b=[...document.querySelectorAll('section.on .chip')].find(b=>b.textContent.trim()==='${t}');if(!b)return 'NO CHIP ${t}';b.click();return 1})()`,
      );
      if (r !== 1) console.log(r);
      await z(250);
    };
  await pick('#pick', pics.slice(0, 6));
  for (let i = 0; i < 60 && (await ev(`P.length<6||P.some(p=>p.state==='wait'||p.state==='open')`)); i++)
    await z(250);
  const mid = async (i) =>
    JSON.parse(
      await ev(
        `(()=>{const b=document.querySelectorAll('.th')[${i}].getBoundingClientRect();return JSON.stringify([b.left+b.width/2-20,b.top+b.height/2])})()`,
      ),
    );
  let a = await mid(0),
    b = await mid(4);
  await touch('touchStart', a);
  await z(350);
  for (let i = 1; i <= 8; i++) {
    await touch('touchMove', [a[0] + ((b[0] - a[0] + 45) * i) / 8, a[1] + ((b[1] - a[1]) * i) / 8]);
    await z(30);
  }
  await touch('touchEnd');
  await z(400);
  await T('order after dragging photo 1 behind 5 (2 3 4 5 1 6)', `P.map(p=>p.id).join(' ')`);
  await ev(`P.sort((a,b)=>a.id-b.id);draw()`);
  await go('faces');
  const at = async (x, y) =>
      JSON.parse(
        await ev(
          `(()=>{const b=$('#fc').getBoundingClientRect();return JSON.stringify([b.left+${x}*fk,b.top+${y}*fk])})()`,
        ),
      ),
    F = async (i, k) => ev(`cur.faces[${i}].${k}`);
  await tap(...(await at(await F(0, 'x'), await F(0, 'y'))));
  await T('tap switches off (false)', 'cur.faces[0].on');
  await snap('f-off');
  await tap(...(await at(await F(0, 'x'), await F(0, 'y'))));
  await T('and on again (true)', 'cur.faces[0].on');
  const n = await ev('cur.faces.length');
  await tap(...(await at(120, 120)));
  await T('tap on nothing adds one (' + (n + 1) + ')', 'cur.faces.length');
  let p = await at(120, 120);
  await touch('touchStart', p);
  for (let i = 1; i <= 6; i++) {
    await touch('touchMove', [p[0] + 10 * i, p[1] + 5 * i]);
    await z(20);
  }
  await touch('touchEnd');
  await z(150);
  await T('moved', 'Math.round(face.x)+","+Math.round(face.y)');
  const r0 = await ev('face.r'),
    h = await at(await ev('face.x+face.r*.707'), await ev('face.y+face.r*.707'));
  await touch('touchStart', h);
  for (let i = 1; i <= 6; i++) {
    await touch('touchMove', [h[0] + 5 * i, h[1] + 5 * i]);
    await z(20);
  }
  await touch('touchEnd');
  await z(150);
  await T('sized from ' + Math.round(r0), 'Math.round(face.r)');
  await chip('Only this one');
  await chip('Blur');
  await T('only this one is blurred', 'cur.faces.map(f=>kindOf(f)).join(" ")');
  await chip('Remove');
  await chip('Blur');
  await T('all blurred', 'P.flatMap(p=>p.faces).every(f=>kindOf(f)==="blur")');
  await snap('f-blur');
  await ev(`cur=P[1];draw()`);
  await z(300);
  await snap('f-blur2');
  await ev(`$('#soft').value=6;$('#soft').oninput({target:$('#soft')})`);
  await z(300);
  await snap('f-soft');
  await pick('#kinds input[type=file]', [pics[4]]);
  await z(600);
  await T('own picture', 'cover.kind');
  await snap('f-own');
  await chip('🦊');
  await go('look');
  await ev(`(()=>{const i=$('#la input[type=text]');i.value='Summer at the beach';i.onchange()})()`);
  await z(400);
  await snap('l-title');
  await T('slides with words', 'slides');
  const mids = async () =>
    JSON.parse(
      await ev(
        `(()=>{const c=$('#wall canvas').getBoundingClientRect(),t=items.get(P[0].id);return JSON.stringify([c.left+t.x*bs,c.top+t.y*bs,t.x,t.y,t.w,t.a])})()`,
      ),
    );
  await ev(`$('#board').scrollLeft=200;0`);
  await z(500);
  let m = await mids();
  console.log('photo 1 at', m.map(Math.round).join(' '));
  await ev(`document.querySelector('#board').scrollLeft=393;0`);
  await z(500);
  m = await mids();
  await tap(clampx(m[0]), m[1]);
  await T('chosen', 'sel&&sel.id');
  await touch('touchStart', [clampx(m[0]), m[1]]);
  for (let i = 1; i <= 6; i++) {
    await touch('touchMove', [clampx(m[0]) + 8 * i, m[1] - 6 * i]);
    await z(30);
  }
  await touch('touchEnd');
  await z(300);
  let q = await mids();
  console.log('dragged by', Math.round(q[2] - m[2]), Math.round(q[3] - m[3]));
  const X = clampx(q[0]);
  await touch('touchStart', [X - 30, q[1]], [X + 30, q[1]]);
  for (let i = 1; i <= 6; i++) {
    await touch('touchMove', [X - 30 - 5 * i, q[1] - 4 * i], [X + 30 + 5 * i, q[1] + 4 * i]);
    await z(30);
  }
  await touch('touchEnd');
  await z(300);
  let w = await mids();
  console.log(
    'two fingers: width',
    Math.round(q[4]),
    '->',
    Math.round(w[4]),
    'tilt',
    q[5].toFixed(2),
    '->',
    w[5].toFixed(2),
  );
  await ev(`(()=>{const i=$('#la input[type=text]');i.value='Ālesund, brød og kaffe';i.oninput()})()`);
  await z(400);
  await snap('l-sel');
  await chip('Done');
  await chip('Save this look');
  await T('own look saved', `keep.get('mine',[]).map(q=>q.name+' '+q.slots.length).join()`);
  await ev(`L.slots=null;delete L.slots;layout();draw()`);
  await z(200);
  await chip('Beach look');
  await T('own look back: width of photo 1', `Math.round(items.get(P[0].id).w)+' slides '+slides`);
  await chip('One per slide');
  await snap('l-single');
  await chip('Only the photos');
  await snap('l-photos');
  await chip('Photo board');
  await chip('Many');
  await chip('A lot');
  await chip('Square');
  await snap('l-many');
  await T('slides', 'slides');
  await c('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await z(300);
  await snap('dark');
};
const clampx = (x) => Math.min(360, Math.max(30, x));
