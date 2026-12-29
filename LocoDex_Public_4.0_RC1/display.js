/* Device-only display preference; never touches the collection or Drive. */
(() => {
  'use strict';
  const key='locodex-public-text-size', sizes=['standard','large','extra'];
  let size='standard';
  try { const saved=localStorage.getItem(key); if(sizes.includes(saved))size=saved; } catch {}
  const apply=()=>{document.documentElement.dataset.textSize=size;};
  apply();
  window.locoDexText={
    get:()=>size,
    set:next=>{
      if(!sizes.includes(next))return;
      size=next;apply();
      try{localStorage.setItem(key,size);}catch{}
    }
  };
})();
