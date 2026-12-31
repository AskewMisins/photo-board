// The app's own picker, with a pretend phone. The folder needs files called 0, 1, 2 … (3000 of them), and the app's page as index.html.
export default async ({ ev, snap, touch, tap, z }) => {
  let bad = 0;
  const is = async (n, x, want = true) => {
    const g = await ev(x),
      ok = typeof want === 'function' ? want(g) : JSON.stringify(g) === JSON.stringify(want);
    if (!ok) bad++;
    console.log((ok ? 'ok   ' : 'BAD  ') + n + (ok ? '' : ': ' + JSON.stringify(g)));
  };
  await ev(`window.state='none'; window.got=[]; window.Phone={
    library(){ const t=Date.UTC(2026,11,30), photos=state==='none'?[]:Array.from({length:3000},(_,i)=>[i,t-i*3*36e5,i%10===3?1:i%50===7?2:0]);
      setTimeout(()=>libraryIs({state,names:['Camera','WhatsApp Images','Photo board'],photos}),30) },
    allow(){ state='full'; Phone.library() }, settings(){}, pick(){ got.push('android') },
    take(l){ const from=got.length; got.push(...l.split(',').map(Number)); setTimeout(()=>incoming(from,got.length),20) },
    about(n){ return (Date.UTC(2026,11,30)-got[n]*3*36e5)+','+got[n] }, facts(){return '{}'}, forget(){} };
    // the server knows the photo by its number, not by its place in the list
    const f=window.fetch; window.fetch=(u)=>f(String(u).startsWith('/in/')?'/big/'+got[+String(u).slice(4)]:u); openLibrary(); 0`);
  await z(300);
  await is('asks first', `$('#lm h2').textContent`, 'See your own photos here?');
  await snap('p-ask');
  const t0 = Date.now();
  await ev(`[...document.querySelectorAll('#lm .btn')][0].click()`);
  await z(1200);
  await is('months', `lib.months.map(g=>g.m).slice(0,2)`, ['December 2026', 'November 2026']);
  await is('its own folder stays out', `lib.show.some(q=>q[2]===2)`, false);
  await is('only the near ones are loaded', `document.querySelectorAll('.lt').length`, (v) => v > 20 && v < 900);
  await snap('p-list');
  const spot = (i) => ev(`(()=>{const b=document.querySelectorAll('.lt')[${i}].getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]})()`);
  await tap(...(await spot(1)));
  await tap(...(await spot(6)));
  await is('two picked', 'lib.on.length', 2);
  const h = await spot(10);
  await touch('touchStart', h);
  await z(450);
  await touch('touchEnd');
  await z(300);
  await is('holding shows it big, and does not pick it', `[$('#view').hidden, vw.i, lib.on.length]`, [false, 10, 2]);
  await snap('p-big');
  for (let k = 0; k < 2; k++) {
    await touch('touchStart', [300, 400]);
    for (let i = 1; i <= 5; i++) await touch('touchMove', [300 - 36 * i, 400]);
    await touch('touchEnd');
    await z(200);
  }
  await is('two swipes on', 'vw.i', 12);
  await ev(`$('#vb .btn').click()`);
  await is('picked from there', 'lib.on.length', 3);
  await is('back goes to the list', `[goBack(), $('#view').hidden, $('#lib').hidden]`, [true, true, false]);
  await z(200);
  await ev(`lib.months[7].chip.click()`);
  await z(700);
  await is('jump to a month', `[Math.round(lib.months[7].box.getBoundingClientRect().top-$('#lm').getBoundingClientRect().top), lib.months[7].grid.children.length>50]`, [0, true]);
  await ev(`[...lib.months[7].grid.children].slice(0,3).forEach(b=>{b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));b.dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));b.click()})`);
  await is('counted per month', `[lib.months[0].chip.textContent, lib.months[7].chip.textContent]`, ['Dec 2026 · 3', 'May 2026 · 3']);
  await snap('p-month');
  await ev(`$('#lb .btn').click()`);
  for (let i = 0; i < 80 && (await ev(`P.length<6||P.some(p=>p.state==='wait'||p.state==='open')`)); i++) await z(250);
  await is('six photos in, with their month', `P.map(monthOf).join()`, '2026-12,2026-12,2026-12,2026-05,2026-05,2026-05');
  await ev(`openLibrary()`);
  await z(600);
  await is('what is on the board is marked', `document.querySelectorAll('.lt.in').length`, 3);
  await is('back closes the picker', `[goBack(), $('#lib').hidden, tab]`, [true, true, 'photos']);
  await ev(`document.querySelector('nav button[data-t="look"]').click()`);
  await z(600);
  await ev(`[...document.querySelectorAll('.style')][2].click()`);
  await z(1800);
  await snap('p-year');
  await is('two months and the year', `[labels.map(l=>l.t).join(), slides]`, ['May,December', 3]);
  console.log(bad ? bad + ' WRONG' : 'all good');
};
