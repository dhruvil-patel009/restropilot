(() => {
 const script=document.currentScript;
 const base=new URL('.',script.src);
 if(!script.hasAttribute('data-static')&&matchMedia('(prefers-reduced-motion: reduce)').matches || document.getElementById('rp-intro'))return;
 if(script.dataset.once==='session'){
   try{if(sessionStorage.rpOpened)return;sessionStorage.rpOpened='1'}catch{}
 }
 const root=document.createElement('div');
 root.id='rp-intro';root.setAttribute('aria-hidden','true');
 const group=document.createElement('div');root.append(group);
 const imgs=['chef','name','tag'].map(k=>{
  const img=new Image();img.className=k;img.alt='';img.src=new URL(k+'.png',base).href;
  group.append(img);return img;
 });
 group.append(document.createElement('b'));
 const start=performance.now();
 Promise.all(imgs.map(i=>i.decode())).then(()=>{
   if(performance.now()-start>750)return;
   document.body.append(root);
   const close=()=>root.remove();
   root.addEventListener('animationend',e=>{if(e.animationName==='rpExit')close()});
   setTimeout(close,2350);
   for(const ev of ['pointerdown','keydown']) window.addEventListener(ev,close,{once:true});
 }).catch(()=>root.remove());
})();
