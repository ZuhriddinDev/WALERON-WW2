import * as T from 'three';
export function memories({scene,root,camera,note,place,block,btn},data,sound,cleanup){
  const elder=place('farmer',-1,0,0,.52),child=place('refugee',1,0,0,-.65);
  child.scale.setScalar(.64);
  place('table',0,0,1);const book=place('books',0,1,1);
  for(let i=0;i<8;i++){
    block(-10+i*3,2,-6,2.99,4,.38,0xc9a26e);
    block(-10+i*3,4,-6,3.1,.24,1,0x744538);
    if(i%3===1)block(-10+i*3,1.51,-5.7,1.64,3,.14,0x316562);
    place('bush',-10+i*3,0,-4);
  }
  const people=Object.values(data.crew).slice(0,9).map((b,i)=>{
    const a=place(i%2?'doctor':'farmer',Math.sin(i*2.4)*3,0,-2+Math.cos(i*2.4)*2);return a;
  });
  const birds=Array.from({length:10},(_,i)=>block(i,10+i%3,-9,.6,.06,.15,0x363632));
  const photos=[localStorage.wal_camp,...Object.keys(data.issues).map(id=>localStorage.getItem('wal_issue_'+id)),...Array.from({length:3},(_,i)=>localStorage.getItem('wal_photo_'+i))].filter(Boolean);
  const image=new Image();image.style.cssText='position:absolute;top:19%;left:50%;width:min(55vw,73vh);transform:translateX(-50%);border:12px solid #eadcbb;box-shadow:0 10px 44px #20180788;filter:sepia(.75);transition:opacity .7s;opacity:0;pointer-events:none';
  root.append(image);
  const names=Object.values(data.crew).map(b=>b.name).join(', ');
  const lines=['1995-yil, 9-may. Toshkent.','— Bobo, mana bu odamlar kim edi?',names||'— Ular mening safdoshlarim edi.',data.letters.at(-1)||'Gulxan yonida hammamiz uyimizni eslardik.',localStorage.wal_commander?'Viktor ham o‘sha kuni biz bilan qaytdi.':'Ba’zi do‘stlarim faqat suratlarda qoldi.','«Men ularning ismlarini unutmadim. Endi sen ham unutma, bolam.»','WALERON WW2　•　1941–1995　•　A game by ZS GAMES'];
  let start,beat=-1,phase=-1;
  btn('Qayta ko‘rish',()=>{start=undefined;beat=phase=-1;});
  return {dispose:cleanup,tick(t){
    start??=t;const sec=Math.max(0,t-start),i=Math.min(6,Math.floor(sec/5));
    if(i!==phase){
      note.textContent=lines[i];phase=i;
      if(i>1&&i<5&&photos.length){image.src=photos[(i-2)%photos.length];image.style.opacity='.96';}
      else image.style.opacity='0';
    }
    if(beat!==Math.floor(sec/.6)&&sec<34){
      beat=Math.floor(sec/.6);const f=[294,440,392,349,330,294,220,262][beat%8];
      sound(f,0,1.65);sound(f*2,.042,.42);
    }
    const rise=T.MathUtils.smoothstep(sec,26,36),zoom=T.MathUtils.smoothstep(sec,4,12);
    camera.position.set(Math.sin(sec*.14)*1.2,2.25+rise*22,6-zoom*3.3+rise*10);
    camera.lookAt(0,1,zoom*.85);
    elder.rotation.y=.55+.13*Math.sin(sec);child.rotation.y=-.65+.23*Math.cos(sec);
    book.rotation.x=rise*.68;
    people.forEach((o,k)=>{o.visible=sec>10&&sec<25;o.rotation.y=Math.sin(t+k)*.44;});
    birds.forEach((o,k)=>{o.position.x=(k*3+sec*2)%32-16;o.rotation.z=Math.sin(sec*8+k)*.47;});
  }};
}
