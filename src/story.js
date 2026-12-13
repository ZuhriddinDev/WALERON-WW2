import * as T from 'three';

const flag=k=>localStorage.getItem('wal_'+k)==='1';
const mark=k=>localStorage.setItem('wal_'+k,'1');
export function ending(){
  const result=flag('broadcast')?'Arxiv efirga uzatildi. Endi Shtaynerning jinoyatlari haqida hamma biladi.':'Arxiv bunker bilan birga yo‘qoldi.';
  const survivors=flag('commander')&&flag('civilians')&&flag('sailors')?' Shahardan va portdan olib chiqilgan oilalar xavfsiz joyda.':'';
  return 'Siz bunker qulashidan oldin chiqishga ulgurdingiz. Shtaynerning qo‘mondonlik markazi yo‘q qilindi. '+result+survivors+' Otryad bazaga qaytdi. Kampaniya yakunlandi. 13 / 13';
}

export class Story{
  constructor(w){
    this.w=w;this.g=w.g;this.d=w.d;this.id=w.id;
    const g=this.g;
    this.notice=document.createElement('div');
    this.notice.style.cssText='position:absolute;left:50%;bottom:23%;transform:translateX(-50%);padding:9px 17px;background:#101916e8;color:#f1da9b;border-left:3px solid #cd9b47;font:bold 15px system-ui;text-align:center;pointer-events:none';
    this.notice.hidden=true;g.hud.elHud.append(this.notice);
    this.intel=Array.from({length:12},(_,i)=>localStorage.getItem('waleron_intel_'+(i+1))).some(Boolean);
    if(this.id===13&&!g.front.stage)localStorage.removeItem('wal_broadcast');
    switch(this.id){
      case 1:w.add('ambulance',-42,68);break;
      case 2:
        this.water=w.batch(new T.BoxGeometry(2.1,.12,2.4),0x544c3f,225);
        for(let i=0;i<225;i++){
          const x=i%75*2-74;
          this.water.setMatrixAt(i,new T.Matrix4().makeTranslation(x,0,65-55*Math.floor(i/75)+3*Math.sin(x*.18)));
        }
        this.water.position.y=-1.55;
        break;
      case 3:{
        if(g.front.stage===0)localStorage.removeItem("wal_commander");
        const pos=g.front.point(-36,48);
        this.commander=g.soldiers.spawnSquadmate({x:pos.x,z:pos.z,squadIndex:2,getTerrainHeight:w.height});
        this.commander.wounded=g.front.stage===0;
        w.add('bike',pos.x-2,pos.z);
        this.crowd=g.front.stage>1?[]:['refugee','farmer','doctor'].map((k,i)=>w.add(k,-43+i*2,24));
        break;
      }
      case 5:
        if(flag('commander')){
          for(let i=0;i<4;i++)g.soldiers.spawnSquadmate({x:10+i*2,z:111,squadIndex:i+1,getTerrainHeight:w.height});
        }
        break;
      case 6:
        if(g.front.stage>0)break;
        this.lost=[0,1,2].map(i=>{
          const a=g.soldiers.spawnSquadmate({x:-36+i*2,z:56,squadIndex:i+1,getTerrainHeight:w.height});
          a.waiting=true;return a;
        });
        w.add('lamp',-32,54);
        break;
      case 7:{
        this.train=new T.Group();w.root.add(this.train);
        const loco=g.assetManager.cloneAsset('kit_steam_engine')?.object;
        if(loco)this.train.add(loco);
        for(let i=1;i<=4;i++){
          const wagon=w.add('wagon',0,i*8.4,0,0);
          this.train.add(wagon);
        }
        w.add('case',0,48);
        this.train.rotation.y=Math.PI/2;
        for(let i=-14;i<=14;i++)w.add('rail',i*10,48,Math.PI/2,.03);
        break;
      }
      case 10:
        this.ship=g.vehicles.ships[0];
        this.crowd=g.front.stage?[]:['refugee','doctor','farmer'].map((k,i)=>w.add(k,-39+i*2,-58));
        break;
      case 12:this.makeCellar();break;
    }
  }
  makeCellar(){
    const w=this.w;
    this.door=this.g.front.point(-62,-22);
    w.add('sign',this.door.x-2,this.door.z);
    const box=(x,y,z,a,b,c,color)=>{
      const o=new T.Mesh(w.keep(new T.BoxGeometry(a,b,c)),w.keep(new T.MeshStandardMaterial({color})));
      w.root.add(o);o.position.set(x,y,z);
      if(b>1)w.solid(x,y-b/2,z,a,b,c);
    };
    box(0,-20.15,0,36,.3,58,0x67584c);box(0,-11,0,36,.3,58,0x333733);
    for(const s of [-1,1]){
      box(s*18,-15.5,0,.4,9,58,0x564e41);box(0,-15.5,s*29,36,9,.4,0x564e41);
      for(let i=0;i<3;i++){
        const x=s*11,z=i*16-16;
        w.add(['school','hospital','school'][i],x,z,-s*Math.PI/2,-20);
        w.solid(x,-20,z,7,7,11);
        w.add('lamp',s*6,z,0,-20);
        w.add(i===1?'doctor':'refugee',s*5,z+2,0,-20);
        const light=new T.PointLight(0xffb561,11,10);light.position.set(s*6,-18,z);w.root.add(light);
      }
    }
    w.add('bed',4,-9,0,-20);w.add('cart',-4,11,0,-20);
    w.add('flag',0,-25,0,-20);
  }
  cue(msg,who='HQ'){
    this.g.hud.showRadio(who,msg,6);this.g.audio.playRadioBeep();
    this.card=msg;this.until=this.d.clock+5;
  }
  evac(arr){
    const w=this.w,base=arr[0].position.clone();
    const van=w.add('ambulance',base.x+6,base.z+7,Math.PI);
    const starts=arr.map(o=>o.position.clone());
    const dest=van.position.clone();
    this.d.cutaway('Evakuatsiya',()=>dest,3.7);
    this.d.tasks.push({obj:van,duration:15,step:t=>{
      arr.forEach((a,i)=>{
        a.position.lerpVectors(starts[i],dest,Math.min(t*3,1));
        a.position.y=w.height(a.position.x,a.position.z)+.065*Math.abs(Math.sin(t*93));
        a.visible=t<.33;
      });
      van.position.z=dest.z+Math.max(0,t-.33)*100;
      van.position.y=w.height(van.position.x,van.position.z);
    }});
  }
  update(t,p,dt){
    const g=this.g,w=this.w,h=g.keys.KeyH,j=g.keys.KeyJ;
    let prompt='';
    if(this.id===1&&t>9&&!this.once){
      this.once=true;this.cue('Mashg‘ulot to‘xtatildi. Havo xavfi!');
      this.d.event('flight');
      if(!this.d.rescue)this.d.event('rescue');
      for(let i=0;i<4;i++){
        const x=p.x+18+i*5,z=p.z-27+i*3;
        g.vfx.spawnExplosion(new T.Vector3(x,w.height(x,z),z),6);
        g.mapBuilder.addBattlefieldFire(x,z);
      }
      g.audio.playExplosion(1,24);
      const at=new T.Vector3(p.x+22,2,p.z-26);
      this.d.cutaway('Havo xavfi',()=>at,2.6);
    }
    if(this.water){
      this.water.position.y=-1.55+Math.min(1,t/70)*.74;
      if(!this.once&&p.z<90){this.cue('Suv ko‘tarilyapti. Aloqa uzilmasin!');this.once=true;}
    }
    if(this.id===3&&g.front.kind==='rescue'&&!this.commander.waiting){
      const a=this.commander;
      if(!a.dead&&a.wounded&&p.z<112){
        const d=p.distanceTo(a.position);
        prompt='Viktor • '+Math.ceil(d)+' m  [H] yordam  /  [J] davom etish';
        if((h&&d<6)||j){
          a.wounded=false;
          if(h&&d<6){mark('commander');this.cue('Viktor tirik. Zirhli guruhga xabar yubordi.');}
          else{a.waiting=true;localStorage.removeItem('wal_commander');this.cue('Viktor ortda qoldi.');}
        }
      }
    }
    if(this.id===4&&!this.once&&Math.abs(p.z)<24&&g.keys.KeyB){
      mark('bridge');this.once=true;this.cue('Ko‘prik saqlandi. Yo‘l ochiq.');
    }
    if(this.id===4&&!this.once&&!this.bridgeTip&&Math.abs(p.z)<24){
      this.bridgeTip=true;this.cue('[B] Ko‘prikni saqlab qoling');
    }
    if(this.id===4&&p.z< -32&&!this.once){
      localStorage.removeItem('wal_bridge');
      this.once=true;this.cue('Ko‘prik quladi. Ortga yo‘l yopildi!');
      const bridge=g.mapBuilder.bridge;
      g.mapBuilder.bridgeDown=true;
      for(const index of bridge.rails)g.wasm.setColliderActive(index,false);
      g.audio.playExplosion(1.4,28);
      this.d.cutaway('Ko‘prik',()=>new T.Vector3(0,0,-7));
      this.d.collapse(new T.Vector3(0,1,0));
      this.d.tasks.push({obj:bridge.group,duration:3,step:r=>{
        bridge.group.position.y=-9*r*r;bridge.group.rotation.z=r*.33;
      }});
    }
    if(this.id===5&&!this.once&&p.z<145){
      this.once=true;this.cue(flag('commander')?'Men Viktor. Guruhim bilan yetib keldik.':'Kolonna yolg‘iz. Viktor aloqaga chiqmadi.');
      this.d.event('convoy');
      const tank=g.vehicles.vehicles.find(v=>!v.destroyed&&v.drivable&&!v.isJeep&&v.faction==='axis');
      if(tank)this.d.cutaway('Zirhli kolonna',()=>tank.mesh.position);
    }
    if(this.lost){
      const d=p.distanceTo(this.lost[1].position);
      if(d<96)prompt='Adashgan guruh • '+Math.ceil(d)+' m  [H]';
      if(d<9&&h){this.lost.forEach(a=>a.waiting=false);this.lost=null;this.cue('Ovozimizni eshitibsiz! Siz bilan ketamiz.');}
    }
    if(this.train){
      this.train.position.set(145-((t+(this.trainShift||0))*8)%300,.2,48);
      if(Math.abs(p.z-48)<50&&!this.once){
        this.once=true;this.cue('So‘nggi tarkib bekatdan chiqmoqda.');g.audio._tone('triangle',385,314,2,.08);
        const x=this.train.position.x;
        this.d.tasks.push({obj:new T.Group(),duration:3,step:r=>{this.train.position.x=x-24*r;}});
        this.d.cutaway('So‘nggi tarkib',()=>this.train.position,3);
        this.trainShift=3;
      }
    }
    if(this.id===8&&p.z<70&&!this.once){
      this.once=true;this.cue('Tog‘ yonbag‘rida ko‘chki boshlandi!');
      this.d.cutaway('Ko‘chki',()=>new T.Vector3(36,w.height(36,32)+2,32));
      const rocks=w.batch(new T.DodecahedronGeometry(1),0x645f54,28);
      g.audio.playExplosion(1.6,45);
      const m=new T.Matrix4();
      this.d.tasks.push({obj:rocks,duration:8,step:r=>{
        for(let i=0;i<28;i++){
          const f=Math.max(0,r*1.5-i*.016),x=56-f*45,z=18+i*1.34;
          m.makeRotationZ(20*f+i).scale(new T.Vector3().setScalar(.75+i%4*.32));
          m.setPosition(x,w.height(x,z)+Math.max(0,23-f*f*45)+Math.abs(Math.sin(13*f))*2,z);rocks.setMatrixAt(i,m);
        }rocks.instanceMatrix.needsUpdate=true;
      }});
    }
    if(this.id===9&&p.z<128&&!this.once){
      this.once=true;this.cue('Uchish yo‘lagi ochildi!');
      for(let i=0;i<3;i++){
        const obj=this.d.model('air_spit_new');
        if(i===0)this.d.cutaway('Aerodrom',()=>obj.position,4);
        this.d.tasks.push({obj,duration:14,step:r=>{
          const f=Math.max(0,r*1.28-i*.13);
          obj.position.set(i*10-10,1.5+Math.max(0,f-.52)**2*126,90-255*f*f);
          obj.rotation.x=Math.min(.42,Math.max(0,f-.52));
        }});
      }
    }
    if(this.id===9&&this.once&&!this.rescued){
      if(!this.pilot){
        this.pilot=w.add('farmer',-26,54);
        this.rescueAt=t+6;
      }
      if(t>=this.rescueAt){
        if(!this.called){this.called=true;this.cue('Samolyot bilan aloqa uzildi. Uchuvchini toping!','RADIO');}
        const d=p.distanceTo(this.pilot.position);
        const bearing=Math.atan2(this.pilot.position.x-p.x,p.z-this.pilot.position.z)+g.player.yaw;
        prompt=d<4?'[H] Uchuvchini qutqarish':'Uchuvchi '+(Math.abs(Math.sin(bearing))<.25?(Math.cos(bearing)>0?'↑':'↓'):Math.sin(bearing)>0?'→':'←')+' '+Math.ceil(d)+' m';
        if(d<4&&h){
          this.rescued=true;prompt='';this.pilot.removeFromParent();
          this.cue('Uchuvchi xavfsiz joyda. Evakuatsiya boshlandi.','RADIO');
          const obj=this.d.model('air_spit_new');
          this.d.tasks.push({obj,duration:14,step:r=>{
            obj.position.set(-26,1.8+35*Math.max(0,1-r*3)**2+180*Math.max(0,r-.6)**2,54+220*(.5-r)**3);
          }});
        }
      }
    }
    if(this.ship&&p.z<32){
      this.ship.baseY=Math.max(-18,this.ship.baseY-dt*.46);
      this.ship.mesh.rotation.x=Math.max(-.42,this.ship.mesh.rotation.x-dt*.011);
      if(!this.once){
        this.once=true;this.cue('Kema cho‘kyapti! Iskalada tirik qolganlar bor.');
        const ship=this.ship;
        this.d.tasks.push({obj:new T.Group(),duration:3,step:r=>{ship.mesh.rotation.x=-r*.18;ship.mesh.position.y=ship.baseY=-1.6-r*3;}});
        this.d.cutaway('Port',()=>new T.Vector3(-44,2,-120));
      }
    }
    if(this.id===11&&p.z<125&&!this.once){this.once=true;this.cue('Qor bo‘roni boshlandi. Guruhdan uzoqlashmang.');}
    if(this.door){
      if(this.underground){
        prompt='Yerosti shaharchasi • qizil bayroq tomon yuring  [J] qaytish';
        if(j||p.z< -23){
          this.underground=false;
          p.copy(j?this.door:g.front.point(-16,-87));g.player.velY=0;
          g.front.trail=[p.clone()];
        }
      }else if(p.distanceTo(this.door)<11){
        this.intel ||= !!localStorage.getItem('waleron_intel_12');
        prompt=this.intel?'[H] Yerosti shaharchasiga tushish':'Maxfiy papka kerak';
        if(this.intel&&h&&g.controlMode==='FOOT'&&g.front.kind==='station'){
          this.underground=true;p.set(0,-20,24);g.player.velY=0;g.player.yaw=0;
        }
      }
    }
    if(this.id===13&&p.z< -29&&!this.choice&&!this.once){
      this.once=true;this.choice=true;
      this.cue('Arxivni butun dunyoga uzatasizmi?','ALOQA MARKAZI');
    }
    if(this.choice){
      prompt='[H] Arxivni efirga uzatish  /  [J] Rad etish';
      if(h||j){
        this.choice=false;
        if(h)mark('broadcast');else localStorage.removeItem('wal_broadcast');
        this.cue(h?'Ularning ismlari unutilmaydi.':'Avval odamlarni olib chiqamiz.','RADIO');
      }
    }
    const label=prompt||(t<this.until?this.card:'');
    if(label!==this.last){this.last=label;this.notice.textContent=label;this.notice.hidden=!label;}
  }
  dispose(){this.notice.remove();}
}
