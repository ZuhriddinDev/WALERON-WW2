import {arenas} from './arenaRules.js';
import * as T from 'three';
import {openDesk} from './desk.js';
import {createWW2Soldier} from './soldierRig.js';

export function lobby(g){
  if(g.link)return;
  const root=document.createElement('dialog');
  root.style.cssText='background:#18211d;color:#f5db98;border:1px solid #b89852;padding:30px;max-width:90vw';
  root.innerHTML=`<h2>WALERON / ONLINE</h2>
    <div><select id="section"><option value="friends">01 / DO‘STLAR</option><option value="battle">02 / ONLINE SHOOTER</option></select>
    <select id="mode"></select></div>
    <select id="chapter"></select><select id="arena"></select>
    <select id="limit"><option>60 ochko</option><option>10 daqiqa</option></select>
    <select id="side"><option value="-1">Avtomatik</option><option value="0">Ittifoqchilar</option><option value="1">Nemislar</option></select>
    <button>Yaratish</button><hr><input maxlength="8" placeholder="Xona kodi"><button>Kirish</button><p role="status"></p><button hidden>Boshlash</button><button>Yopish</button>`;
  document.body.append(root);
  for(const o of root.querySelectorAll('select,input,button'))o.style.cssText='padding:10px;background:#343e35;color:#fff5ce;border:1px solid #bca467;font:16px system-ui;margin:4px';
  const [create,join,start,cancel]=root.querySelectorAll('button'),msg=root.querySelector('p[role]'),mode=root.querySelector('#mode');
  const chapter=root.querySelector('#chapter');
  for(let i=1;i<=13;i++)chapter.add(new Option('CH. '+i,i));
  const section=root.querySelector('#section'),arena=root.querySelector('#arena'),side=root.querySelector('#side'),limit=root.querySelector('#limit');
  arenas.slice(0,4).forEach((name,i)=>arena.add(new Option(name,i)));
  mode.onchange=()=>{
    chapter.hidden=mode.value!=='coop';arena.hidden=mode.value!=='arena';
    side.hidden=limit.hidden=section.value==='friends';
  };
  section.onchange=()=>{
    mode.replaceChildren();
    for(const [value,title] of section.value==='friends'?[['coop','Kampaniya • 2–4'],['sandbox','Sandbox'],['world','Free World • 1–4']]:[['arena','10 vs 10'],['front','60 vs 60 • Katta front']])mode.add(new Option(title,value));
    mode.onchange();
  };section.onchange();
  root.showModal();
  let link;
  function connect(packet){
    if(link)return;
    if(packet.t==='join'&&!/^[0-9A-F]{8}$/.test(packet.code)){msg.textContent='8 belgili xona kodini kiriting.';return;}
    msg.textContent='Ulanmoqda… Bepul server ishga tushishi bir daqiqa olishi mumkin.';link=new Party(g);
    link.connect(packet,()=>{
      msg.textContent='Kod  '+link.code+'   •   '+link.members.length+'   /   '+link.mode;
      msg.textContent+=link.isHost?(link.mode==='coop'&&link.members.length<2?' • Kodni do‘stingizga yuboring.':' • Boshlashni bosing.'):' • Xona egasi boshlashini kuting.';
      start.hidden=!link.isHost;start.disabled=link.mode==='coop'&&link.members.length<2;
    },()=>{root.remove();},reason=>{
      link=null;msg.textContent=reason;start.hidden=true;
    });
  }
  create.onclick=()=>connect({t:'create',mode:mode.value,chapter:+chapter.value,index:+arena.value,team:+side.value,timed:limit.selectedIndex===1,
    world:mode.value==='world'?JSON.parse(localStorage.wal_shared_world||'null')||{
      bridge:!!localStorage.wal_bridge,civilians:!!localStorage.wal_civilians
    }:undefined});
  join.onclick=()=>connect({t:'join',team:+side.value,code:root.querySelector('input').value.trim().toUpperCase()});
  start.onclick=()=>link?.send({t:'start'});
  cancel.onclick=()=>{link?.leave();root.remove();};
  root.oncancel=cancel.onclick;
}

class Party{
  constructor(g){
    this.g=g;this.avatars=new Map();this.states=new Map();this.members=[];this.score=[0,0];this.next=0;
  }
  get status(){return this.code+'   •   '+(this.team?'B':'A')+'   '+this.score.join(' : ')+'   •   WASD / Click';}
  connect(first,update,ready,fail){
    const socket=this.ws=new WebSocket(location.hostname==='waleron-ww2.onrender.com'?'wss://waleron-ww2-online.onrender.com/room':(location.protocol==='https:'?'wss://':'ws://')+location.host+'/room');
    socket.onopen=()=>this.send(first);
    socket.onclose=event=>{
      if(!this.closed&&!this.started&&event.code===1006&&(this.retries||0)<6){
        this.retries=(this.retries||0)+1;
        setTimeout(()=>{if(!this.closed)this.connect(first,update,ready,fail);},2500*this.retries);
        return;
      }
      if(this.closed)return;
      this.leave();
      if(this.started){
        document.querySelector('#operations nav button')?.click();
        if(this.mode==='coop'&&!this.g.front?.finished&&this.g.state!=='CINEMATIC')this.g.returnToMainMenu();
      }
      fail(event.code===1008?'Xona kodi noto‘g‘ri, xona to‘lgan yoki bob boshlangan.':'Ulanish uzildi. Server uyg‘onishi uchun biroz kutib, qayta urinib ko‘ring.');
    };
    socket.onmessage=({data})=>{
      const m=JSON.parse(data),g=this.g;
      switch(m.t){
        case 'joined':
          this.id=m.id;this.code=m.code;this.mode=m.mode;this.team=m.team;this.chapter=m.chapter;this.isHost=m.host===m.id;break;
        case 'roster':
          this.members=m.members;this.score=m.score;
          for(const [id,o] of this.avatars)if(!m.members.some(a=>a[0]===id)){
            o.userData.car?.removeFromParent();o.removeFromParent();this.avatars.delete(id);this.states.delete(id);
          }
          update();break;
        case 'start':
          this.started=true;ready();g.link=this;this.map=m.map;this.index=m.index;this.unit=m.unit;
          if(this.mode==='coop'){
            g.loadAndStartChapter(this.chapter).then(()=>this.attach(g.scene));
          }else if(m.unit!=null)openDesk(g.hud,'battle',this).then(()=>{if(!this.closed)this.panel();});
          else openDesk(g.hud,this.mode==='world'?'world':this.mode==='sandbox'?'editor':'team',this).then(()=>this.panel());
          break;
        case 'flash':this.onFlash?.(m);break;
        case 'frame':this.frame=m;break;
        case 'state':this.states.set(m.id,m);break;
        case 'voice':new Audio('data:audio/webm;base64,'+m.data).play().catch(()=>{});break;
        case 'map':this.map=m.map;this.onMap?.(m.map);break;
        case 'world':if(!this.isHost)this.sync(m);break;
        case 'hit':{
          const a=g.soldiers.enemies[m.index];
          if(this.isHost&&a&&!a.dead)g.soldiers.damageUnit(a,35);break;
        }
        case 'tag':
          this.score=m.score;
          if(m.id===this.id)this.reset=true;
          break;
        case 'win':
          this.label.textContent='G‘alaba • '+(m.team?'B':'A');this.ended=true;
          break;
      }
    };
  }
  attach(scene){
    this.scene=scene;if(this.mode==='coop')this.panel();
  }
  panel(){
    if(this.closed)return;
    const panel=this.box=document.createElement('div');
    panel.style.cssText='position:fixed;z-index:9501;right:1%;bottom:1%;color:white;padding:8px;background:#12211de0;font:14px monospace;pointer-events:auto';
    const text=this.label=document.createElement('span');text.textContent=this.code+'  /  V • Mic  ';
    const mic=this.mic=document.createElement('button');mic.textContent='Mic OFF';
    const out=document.createElement('button');out.textContent='Chiqish';
    out.onclick=()=>{this.leave();if(this.mode==='coop')this.g.returnToMainMenu();else document.querySelector('#operations nav button')?.click();};
    mic.onclick=()=>this.voice();
    this.key=e=>{if(e.code==='KeyV'&&!e.repeat)this.voice();};
    window.addEventListener('keydown',this.key);
    panel.append(text,mic,out);document.body.append(panel);
  }
  async voice(){
    if(this.stream){this.stopMic();return;}
    if(this.asking)return;
    this.asking=true;
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:true});
      this.stream=stream;
      if(this.closed){this.stopMic();return;}
      const rec=new MediaRecorder(stream,{mimeType:'audio/webm',audioBitsPerSecond:24000});
      rec.ondataavailable=e=>{
        if(this.stream!==stream)return;
        const r=new FileReader();r.onload=()=>this.send({t:'voice',data:r.result.split(',')[1]});r.readAsDataURL(e.data);
      };
      rec.onstop=()=>{if(this.stream===stream&&stream.active)rec.start();};
      rec.start();this.timer=setInterval(()=>{if(rec.state==='recording')rec.stop();},520);
      this.mic.textContent='Mic ON';
    }catch{this.stopMic();this.mic.textContent='Mic ×';}finally{this.asking=false;}
  }
  stopMic(){
    clearInterval(this.timer);this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;
    if(this.mic)this.mic.textContent='Mic OFF';
  }
  send(m){if(!this.closed&&this.ws.readyState===1&&this.ws.bufferedAmount<120000)this.ws.send(JSON.stringify(m));}
  publish(map){clearTimeout(this.debounce);this.debounce=setTimeout(()=>this.send({t:'map',map}),120);}
  sync(m){
    const g=this.g,f=g.front;
    if(!f||g.state!=='PLAYING')return;
    if(m.done&&!f.finished){
      f.finished=true;
      if(g.currentChapter.id===13)g._startBunkerDetonationCinematic();
      else g._completeChapter();
      return;
    }
    if(Number.isInteger(m.stage)&&m.stage>f.stage&&f.plan[m.stage]){
      f.stage=m.stage;f.enter();g._refreshObjectiveHeader();
    }
    m.units.forEach(([x,y,z,hp],i)=>{
      const a=g.soldiers.enemies[i];if(!a||a.dead)return;
      if(hp<=0)g.soldiers.damageUnit(a,9999);
      else{a.position.set(x,y,z);a.hp=hp;}
    });
  }
  move(p,yaw,scene){
    if(this.closed||this.ended)return;
    if(this.reset){p.set(0,1.64,this.team?28:-28);this.reset=false;}
    const now=performance.now();
    if(now>=this.next){
      this.next=now+85;
      this.send({t:'state',p:[p.x,p.y,p.z,yaw],ride:this.ride});
      if(this.isHost&&this.mode==='coop'){
        const g=this.g;
        this.send({t:'world',stage:g.front.stage,units:g.soldiers.enemies.slice(0,180).map(a=>[a.position.x,a.position.y,a.position.z,a.dead?0:a.hp])});
      }
    }
    for(const [id,m] of this.states){
      let o=this.avatars.get(id);
      const [x,y,z,a]=m.p;
      if(!o){
        o=createWW2Soldier(this.mode==='coop'||this.team===m.team?'allied':'axis').root;
        o.position.set(x,y,z);scene.add(o);this.avatars.set(id,o);
      }
      if(this.mode==='world'&&this.makeRide){
        if(m.ride&&!o.userData.car)o.userData.car=this.makeRide();
        if(o.userData.car){
          o.userData.car.visible=!!m.ride;
          o.userData.car.position.set(x,y-2.55,z);o.userData.car.rotation.y=a;
        }
        o.visible=!m.ride;
      }
      o.position.lerp(new T.Vector3(x,this.mode==='coop'?y:y-1.64,z),.45);o.rotation.y=a+Math.PI;
    }
  }
  tag(camera){
    const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(0,0),camera);
    let hit=ray.intersectObjects([...this.avatars.values()],true)[0]?.object;
    while(hit&&hit.parent!==this.scene)hit=hit.parent;
    for(const [id,o] of this.avatars)if(hit===o)this.send({t:'tag',id});
  }
  leave(){
    this.closed=true;this.stopMic();clearTimeout(this.debounce);
    if(this.key)window.removeEventListener('keydown',this.key);
    this.box?.remove();this.ws?.close();for(const a of this.avatars.values())a.removeFromParent();
    if(this.g.link===this)this.g.link=null;
  }
}
