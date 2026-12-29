// Is it really gone? Looks inside every saved file, and paints other colours under each cover: the saved picture must stay exactly the same.
export default async ({ ev, snap, pick, z, pics, OUT, fs }) => {
  await pick('#pick', pics);
  for (
    let i = 0;
    i < 120 && (await ev(`P.length<${pics.length}||P.some(p=>p.state==='wait'||p.state==='open')`));
    i++
  )
    await z(250);
  const go = async (n) => {
      await ev(`document.querySelector('nav button[data-t="${n}"]').click()`);
      await z(400);
    },
    dump = async (k) => {
      const n = await ev('files.length');
      for (let i = 0; i < n; i++) {
        const b = await ev(
          `files[${i}].arrayBuffer().then(b=>{let s='';const u=new Uint8Array(b);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)})`,
        );
        fs.writeFileSync(`${OUT}/${k}-${i + 1}.jpg`, Buffer.from(b, 'base64'));
      }
      return n;
    };
  const finish = async (n) => {
    await go('save');
    for (let i = 0; i < 80 && (await ev(`files.length<${n}`)); i++) await z(200);
  };
  for (const m of ['board', 'single', 'photos']) {
    await ev(`L.mode='${m}';layout()`);
    await finish(await ev(m == 'photos' ? 'P.length' : 'slides'));
    console.log(m, await dump(m), 'files');
  }
  for (const kind of ['🐻', '⭐', '❤️', 'blur']) {
    console.log(
      kind,
      'leaks:',
      await ev(`(()=>{for(const p of P)if(!p.c.getContext){const c=cv(p.w,p.h);c.getContext('2d').drawImage(p.c,0,0);p.c=p.s=c} cover.kind='${kind}';const res=[];for(const p of P)for(const f of p.faces){ f.pk=0; const R=f.r*.73, n=Math.ceil(f.r*2), shot=()=>{const c=cv(n,n);drawPhoto(c.getContext('2d'),p,{x:f.x-f.r,y:f.y-f.r,w:2*f.r,h:2*f.r},0,0,n,n);return c.getContext('2d').getImageData(0,0,n,n).data}; const real=Math.random; Math.random=()=>.5; const a=shot(); const x=p.c.getContext('2d'), keepc=cv(p.w,p.h); keepc.getContext('2d').drawImage(p.c,0,0);
   if('${kind}'==='blur'){ patch(p,f); const k=f.pk; } 
   x.fillStyle='#0f0'; x.fillRect(f.x-f.r,f.y-f.r,2*f.r,2*f.r); const b=shot(); Math.random=real; x.drawImage(keepc,0,0); f.pk=0; let m=0; for(let j=0;j<n;j++)for(let i=0;i<n;i++){ if(Math.hypot(i+.5-n/2,j+.5-n/2)>n/2-1.5)continue; const o=(j*n+i)*4; m=Math.max(m,Math.abs(a[o]-b[o]),Math.abs(a[o+1]-b[o+1]),Math.abs(a[o+2]-b[o+2])); } res.push(m); if(m>2)console.log(Math.round(f.r),m,p.id) } cover.kind='🐻'; return res.length+' faces, biggest difference '+Math.max(...res)+', more than 2: '+res.filter(m=>m>2).length })()`),
    );
  }
};
