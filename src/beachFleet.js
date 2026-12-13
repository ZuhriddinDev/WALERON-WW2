import {clamp} from './beach.js';

export function fleet(batch,put,flush){
  const ships=batch(600);
  return (g,t,keys,allow)=>{
    ships.count=0;
    const p=g.player.p;
    let shift=89;
    const box=(c,x,...args)=>put(ships,c,x+shift,...args);
    const enter=allow&&keys.KeyE&&!g.eDown;
    g.eDown=keys.KeyE;
    const dock=89;
    if(g.aboard&&g.aboard!==g.player)g.aboard=null;
    if(enter&&g.aboard){g.aboard=null;p.set(dock,0,84);}
    else if(enter&&t>=13&&Math.hypot(p.x-dock,p.z-84)<15){
      g.aboard=g.player;p.set(dock,0,106);
    }
    if(!g.aboard&&Math.hypot(p.x-dock,p.z-84)<15)g.say('E · Transport kemasiga chiqish');
    if(g.aboard){
      p.x=clamp(p.x,dock-4,dock+4);p.z=clamp(p.z,103,128);
      if(Math.abs(p.x-dock)>1.6&&Math.abs(p.z-114)<.9)p.z=p.z<114?113:115;
      g.deck=2.25+clamp((p.z-106)/6,0,1)*1.5;
      g.say('E · Qirg‘oqqa qaytish');
    }
    // Boardable tender, companionway, cabin and benches.
    box(0x3c484b,0,.62,116,11,3.2,30);
    for(let j=0;j<10;j++)box(0x836747,0,2.23+j*.15,106+j*.6,9,.24,.65);
    box(0x675343,0,3,121,10,1.42,19);
    for(const s of [-1,1]){
      box(0x778280,s*4.85,5.5,121,.3,3.6,15);
      box(0x758484,s*3.35,5.5,114,3.1,3.6,.3);
      box(0x6c4c33,s*3.65,4.2,121,1.4,.85,9);
      for(let j=0;j<4;j++)box(0xb4cabc,s*4.63,5.8,116+j*3,.11,1.16,1.6);
    }
    box(0x526160,0,5.5,129,10,3.6,.3);
    box(0x646e69,0,7.4,121,11,.35,16);
    shift=0;
    for(let i=0;i<16;i++){
      const x=(i%6-2.5)*95+Math.sin(.042*t+i)*22,z=225+Math.floor(i/6)*75+Math.sin(i)*17;
      const sink=i===2?clamp((t-25)/60,0,1):0;
      const y=1+Math.sin(t+i)*.3-17*sink;
      box(0x374446,x,y,z,68,6,12,sink*.25);
      box(0x656e69,x,y+4,z,59,2,11,sink*.25);
      box(0x536263,x,y+8,z,17,7,8);
      box(0x333c40,x+5,y+14,z,4,7,4);
      box(0x434c51,x-6,y+14,z,.45,14,.45);
      for(const s of [-1,1])box(0x414d4f,x+s*19,y+6,z,7,4,6);
    }
    for(let i=0;i<30;i++){
      const x=(i%2?1:-1)*(124+(i%10)*15)+Math.sin(i+g.seed)*5;
      const z=Math.max(76,178+(i%7)*12-t*(2+i%3));
      box(0x475152,x,.22,z,5,1.65,10);
      box(0x222e2d,x,1.08,z,4,.3,8);
      box(0xe2dfc7,x,.2,z+6,4,.24,2);
    }
    for(const s of [-1,1]){
      const f=clamp((t-14)/25,0,1),x=s*(36+32*f),z=101+14*f;
      box(0xa66532,x,.33,z,3,1.3,6);
      box(0xd8d2bd,x,1,z,2,.6,3);
      if(f<1)box(0x575331,s*68,.24,115,.6,.8,.7);
      else g.savedIds.add('sea'+s);
    }
    flush(ships);
  };
}
