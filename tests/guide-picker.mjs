// The two pictures of the app's own picker for the README, with a pretend phone. The folder needs the app's page as index.html and photos called 0 … 39.
export default async ({ ev, snap, z }) => {
  await ev(`window.Phone={library(){const t=Date.UTC(2026,7,28);setTimeout(()=>libraryIs({state:'full',names:['Camera'],photos:Array.from({length:40},(_,i)=>[i,t-i*4*864e5,0])}),30)},allow(){},settings(){},pick(){},take(){},about(){return ''},facts(){return '{}'},forget(){}};openLibrary();0`);
  await z(1500);
  await ev(`window.mark=(L,from)=>{document.querySelectorAll('.mk').forEach(e=>e.remove());L.forEach(([e,p,right],i)=>{const r=(typeof e==='string'?document.querySelector(e):e).getBoundingClientRect(),x=Math.max(4,r.left-p),y=Math.max(4,r.top-p),w=Math.min(innerWidth-4,r.right+p)-x,h=Math.min(innerHeight-4,r.bottom+p)-y,b=document.createElement('div'),n=document.createElement('div');b.className=n.className='mk';b.style.cssText='position:fixed;z-index:99;border:3px solid #d4201f;border-radius:10px;box-sizing:border-box;left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px';n.style.cssText='position:fixed;z-index:100;width:28px;height:28px;border-radius:50%;background:#d4201f;color:#fff;font:700 17px/28px sans-serif;text-align:center;box-shadow:0 0 0 2px #fff;left:'+Math.min(innerWidth-32,Math.max(4,right?x+w-14:x-12))+'px;top:'+Math.max(4,y-13)+'px';n.textContent=i+1+from;document.body.append(b,n)})};
    const T=[...document.querySelectorAll('.lt')];for(const i of [1,3])for(const n of ['pointerdown','pointerup','click'])T[i].dispatchEvent(n==='click'?new MouseEvent(n,{bubbles:true}):new PointerEvent(n,{bubbles:true}));mark([['#ls',-2],[document.querySelectorAll('.lt')[1],1,1],['#lb .btn',3]],0);0`);
  await z(400);
  await snap('pa');
  await ev(`mark([],0);libBig(document.querySelectorAll('.lt')[4]&&4);0`);
  await z(1200);
  await ev(`mark([['#va',-30],['#vb .btn',3]],3);0`);
  await z(200);
  await snap('pb');
};
