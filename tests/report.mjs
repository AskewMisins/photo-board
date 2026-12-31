// Report a problem: nothing private may be in it, it must describe what went wrong, and it must come back after a stop.
export default async ({ ev, snap, pick, z, pics, c }) => {
  let bad = 0;
  const ok = (what, yes, more = '') => {
    if (!yes) bad++;
    console.log(yes ? 'ok  ' : 'BAD ', what, yes ? '' : more);
  };
  const secret = ['Anna', 'IMG_20261224', 'beach-with-anna', '192.168.1.20', 'fe80::1', 'mum@example.com', 'eyJhbGciOiJIUzI1NiJ9', 'content://', 'Summer in Bergen', '/storage/emulated'];
  await ev(`oops('Cannot read "Anna" of content://media/external/images/77 and /storage/emulated/0/DCIM/IMG_20261224_1.jpg');
    oops("mum@example.com at 192.168.1.20 or fe80::1:2:3 sent eyJhbGciOiJIUzI1NiJ9abcdefghijklmnop for 'Summer in Bergen' beach-with-anna.HEIC"); 'ok'`);
  await pick('#pick', pics);
  for (let i = 0; i < 80 && (await ev(`!P.length || P.some((p) => p.state === 'wait' || p.state === 'open')`)); i++) await z(250);
  await ev(`L.title = 'Summer in Bergen'; P[0].text = 'Anna on the beach'; P[0].name = 'beach-with-anna.jpg'; draw(); 'ok'`);
  await z(400);
  for (const t of ['faces', 'look', 'save']) {
    await ev(`document.querySelector('nav button[data-t="${t}"]').click(); 'ok'`);
    await z(t === 'save' ? 2500 : 400);
  }
  await ev(`setTimeout(() => { null.x }, 0); Promise.reject(new Error('made up')); 'ok'`);
  await z(200);
  await ev(`document.querySelector('nav button[data-t="photos"]').click(); 'ok'`);
  await z(400);
  await snap('r1-first-page');
  ok('footer names the version', (await ev(`$('#foot').innerText`))?.includes('Photo board ' + (await ev('VERSION'))));
  await ev(`[...document.querySelectorAll('#foot button')][0].click(); 'ok'`);
  await z(400);
  await snap('r2-report');
  const t = await ev(`document.querySelector('#rep pre').textContent`);
  console.log(t);
  ok('nothing private', !secret.some((s) => t.toLowerCase().includes(s.toLowerCase())), secret.filter((s) => t.includes(s)).join());
  for (const [ua, want] of [
    ['Mozilla/5.0 (Linux; Android 17; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/155.0.0.0 Mobile Safari/537.36', 'Chrome/155'],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', 'Version/18'],
    ['Mozilla/5.0 (Android 16; Mobile; rv:150.0) Gecko/150.0 Firefox/150.0', 'Firefox/150'],
  ]) {
    await c('Emulation.setUserAgentOverride', { userAgent: ua });
    ok('web engine ' + want, (await ev('report()')).includes('Web engine: ' + want + '\n'));
  }
  await c('Emulation.setUserAgentOverride', { userAgent: '' });
  ok('names the errors', /made up/.test(t) && /null/.test(t));
  ok('names the steps', ['photos added', 'opened Faces', 'pictures made', 'all photos ready'].every((s) => t.includes(s)));
  ok('no link carries the report', (await ev(`[...document.querySelectorAll('#rep a, #foot a')].every((a) => /^https:\\/\\/github\\.com\\/AskewMisins\\/photo-board\\/[a-z/]+$/.test(a.href))`)) === true);
  ok('back goes to the photos', (await ev(`goBack() && tab`)) === 'photos');
  ok('a normal start says nothing', (await ev(`$('#stop').hidden`)) === true);
  // stopped in the middle: the page never got the chance to say goodbye
  const { identifier } = await c('Page.addScriptToEvaluateOnNewDocument', {
    source: `localStorage.setItem('photoboard.open', Date.now())`,
  });
  await c('Page.reload');
  await z(1200);
  await c('Page.removeScriptToEvaluateOnNewDocument', { identifier });
  ok('after a stop it asks once', (await ev(`$('#stop').innerText`))?.includes('stopped last time'));
  await snap('r3-stopped');
  await ev(`[...document.querySelectorAll('#stop button')][1].click(); 'ok'`);
  await z(300);
  ok('Not now puts it away', (await ev(`$('#stop').hidden`)) === true);
  ok('the list survived', (await ev(`report()`)).includes('the app stopped while it was open'));
  await c('Page.reload');
  await z(1200);
  ok('and it does not ask again', (await ev(`$('#stop').hidden`)) === true);
  await ev(`toReport(); 'ok'`);
  await z(300);
  await ev(`[...document.querySelectorAll('#rep button')].find((b) => b.textContent === 'Clear').click(); 'ok'`);
  ok('Clear the list', (await ev(`report()`)).includes('nothing yet'));
  await ev(`trail.set(Array.from({ length: 500 }, () => [Date.now() - 8 * 864e5, 'start']).concat([[Date.now(), 'look'], [Date.now(), 'my own words'], 'x', null])); 'ok'`);
  ok('old and unknown lines are left out', (await ev(`trail.get().length`)) === 1);
  console.log(bad ? `${bad} WRONG` : 'all good');
};
