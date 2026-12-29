// The normal way through: pick photos, see the faces, change the look, save.
export default async ({ ev, snap, pick, z, pics }) => {
  await snap('0-empty');
  const t = Date.now();
  await pick('#pick', pics);
  for (
    let i = 0;
    i < 120 &&
    (await ev(`!P.length||P.length<${pics.length}||P.some(p=>p.state==='wait'||p.state==='open')`));
    i++
  )
    await z(250);
  console.log(
    'scan',
    Date.now() - t,
    'ms for',
    await ev('P.length'),
    '| faces',
    await ev(`P.map(p=>p.state+' '+p.faces.length).join(', ')`),
  );
  await snap('1-photos');
  const go = async (n) => {
    await ev(`document.querySelector('nav button[data-t="${n}"]').click()`);
    await z(500);
  };
  await go('faces');
  await snap('2-faces');
  await go('look');
  await snap('3-look');
  console.log('slides', await ev('slides'));
  for (const b of ['cork', 'wood', 'plain']) {
    await ev(`L.bg='${b}';draw();$('#board').scrollLeft=393*.93*${b === 'cork' ? 1 : 2}`);
    await z(400);
    await snap('4-' + b);
  }
  await go('save');
  await z(2500);
  await snap('5-save');
  console.log(await ev(`files.map(f=>f.name+' '+(f.size/1024|0)+'K').join(', ')`));
};
