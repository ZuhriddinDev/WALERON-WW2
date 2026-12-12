import {catalog1940,geometry,paint as surface} from './atmospherePack.js';
import {directorMode} from './directorMode.js';
import * as T from 'three';
import {ASSET_MANIFEST} from './assetManifest.js';
import {types,model} from './lifeModels.js';
import {createWW2Soldier} from './soldierRig.js';

const gridN=81;
export function validateMap(data,catalog){
  if(!data||data.version!==2||!Array.isArray(data.items)||data.items.length>300||
    !['Tong','Kun','Oqshom','Tun'].includes(data.time)||!['Ochiq','Yomg‘ir','Qor'].includes(data.weather)||
    !['Yetib borish','Qutqarish','Sayohat'].includes(data.goal))throw Error('Format');
  if(!data.items.every(a=>Array.isArray(a)&&a.length===4&&catalog.includes(a[0])&&a.slice(1).every(v=>Number.isFinite(v)&&Math.abs(v)<=40)))throw Error('Model');
  for(const [k,max] of [['heights',10],['paint',3]]){
    if(!Array.isArray(data[k])||data[k].length!==gridN**2||!data[k].every(v=>Number.isInteger(v)&&Math.abs(v)<=max))throw Error(k);
  }
  return data;
}

export function workspace({hud,root,bar,btn,note,view,scene,camera,sun,controls,extras,mode,link,reopen}){
  const home=mode==='home',team=mode==='team',game=window.__WALERON_GAME__;
  const editorFov=camera.fov;
  if(team){
    const mark=document.createElement('span');
    mark.textContent='+';
    mark.style.cssText='position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);color:white;text-shadow:0 0 3px black;pointer-events:none;font:22px monospace;z-index:5';
    root.append(mark);
  }
  const catalog=[...types,'NPC','Start','Finish'];
  const seen=new Set();
  for(const [k,s] of Object.entries(ASSET_MANIFEST)){
    if(['map','vehicle','aircraft','ship'].includes(s.category)&&!seen.has(s.path)){
      seen.add(s.path);catalog.push(k);
    }
  }
  catalog.push(...catalog1940);
  const empty=()=>({version:2,items:[],heights:Array(6561).fill(0),paint:Array(6561).fill(0),time:'Kun',weather:'Ochiq',goal:'Yetib borish'});
  let data=empty(),yaw=0,remove=false,preview=false,playing=false,slot=0,stat=0;
  const history=[],list=[],keys={},ray=new T.Raycaster(),mouse=new T.Vector2();
  const saveKey=()=>link?'wal_shared_'+link.code:'wal_scene_'+slot;
  const color=new T.Color(),green=home?0x89a754:0x7c874d;
  const geom=new T.PlaneGeometry(80,80,80,80).rotateX(-Math.PI/2);
  const pos=geom.attributes.position;
  const tint=new T.BufferAttribute(new Float32Array(pos.count*3),3);
  geom.setAttribute('color',tint);
  const terrain=new T.Mesh(geom,new T.MeshStandardMaterial({vertexColors:true,flatShading:true}));
  scene.add(terrain);extras.push(geom,terrain.material);
  function index(x,z){return T.MathUtils.clamp(Math.round(z)+40,0,80)*81+T.MathUtils.clamp(Math.round(x)+40,0,80);}
  const height=(x,z)=>data.heights[index(x,z)]*.36;
  const group=new T.Group();scene.add(group);
  const markerGeo=new T.CylinderGeometry(.25,.25,2,6);
  const red=new T.MeshBasicMaterial({color:0xffa13c}),blue=new T.MeshBasicMaterial({color:0x51b8ff});
  extras.push(markerGeo,red,blue);
  function add(item){
    const [name,x,z,a]=item;
    const obj=new T.Group();obj.position.set(x,height(x,z),z);obj.rotation.y=a;group.add(obj);
    const entry={item,obj};list.push(entry);
    const put=o=>{
      if(!obj.parent||!o)return;
      obj.add(o);
      if(name==='NPC'||['doctor','farmer','refugee','Start','Finish'].includes(name))return;
      const bounds=new T.Box3().setFromObject(obj);
      if(bounds.max.y>obj.position.y+.6&&!['rail','wheat','bush','marsh','balloon','chute'].includes(name))entry.bounds=bounds;
    };
    if(name==='Start'||name==='Finish'){
      const bar=new T.Mesh(markerGeo,name==='Start'?blue:red);bar.position.y=1;put(bar);
    }else if(name==='NPC'){
      entry.rig=createWW2Soldier('allied','rifleman');put(entry.rig.root);
     }else if(catalog1940.includes(name))put(new T.Mesh(geometry(name),surface));
    else if(types.includes(name))put(model(name));
    else game.assetManager.loadAsset(name).then(()=>put(game.assetManager.cloneAsset(name)?.object));
  }
  function rebuild(){
    group.clear();list.length=0;
    for(let i=0;i<pos.count;i++){
      pos.setY(i,data.heights[i]*.36);
      color.setHex([green,0x497f91,0x8d7150,0x396f86][data.paint[i]]||green).multiplyScalar(.96+.04*Math.sin(i*123));
      tint.setXYZ(i,color.r,color.g,color.b);
    }
    pos.needsUpdate=tint.needsUpdate=true;geom.computeVertexNormals();geom.computeBoundingSphere();
    data.items.forEach(add);
    const night=data.time==='Tun';
    sun.intensity=night?.16:data.time==='Oqshom'?1.55:2.3;
    scene.children.find(o=>o.isHemisphereLight).intensity=night?.48:1.72;
    sun.color.setHex(data.time==='Kun'?0xffedcf:night?0x829acf:0xffa662);
    scene.background.setHex(night?0x182d4b:data.weather==='Ochiq'?data.time==='Kun'?0x99b9ce:0xdb9265:0x879598);
    scene.fog=new T.FogExp2(scene.background,data.weather==='Ochiq'?.007:.022);
    for(const [key,el] of Object.entries(settings))el.value=data[key];
  }
  const settings={};
  const rain=new T.InstancedMesh(new T.BoxGeometry(.04,1,.04),new T.MeshBasicMaterial({color:0xddeaff}),420);
  rain.frustumCulled=false;scene.add(rain);extras.push(rain,rain.geometry,rain.material);
  function save(){
    if(home||team)return;
    try{localStorage.setItem(saveKey(),JSON.stringify(data));}catch{note.textContent='Xotira to‘ldi';}
    link?.publish(data);
  }
  function snapshot(){history.push(structuredClone(data));if(history.length>24)history.shift();}
  function load(){
    const raw=localStorage.getItem(saveKey());
    data=empty();
    try{
      if(raw)data=validateMap(JSON.parse(raw),catalog);
      else if(slot===0&&!link){
        const old=JSON.parse(localStorage.getItem('waleron_scene_v1')||'[]');
        data.items=validateMap({...data,items:old},catalog).items;
      }
    }catch{note.textContent='Xarita o‘qilmadi';}
    history.length=0;rebuild();
  }
  function select(items,change){
    const el=document.createElement('select');for(const key of items)el.add(new Option(key,key));
    el.onchange=()=>change(el.value);bar.append(el);return el;
  }
  const toolbar=document.createElement('div');
  toolbar.style.cssText='display:flex;gap:5px;flex-wrap:wrap';
  bar.style.maxHeight='32vh';bar.style.overflow='auto';
  const status=()=>{note.textContent=(remove?'O‘chirish':tool.value==='Model'?choice.value+' '+Math.round(yaw*180/Math.PI)+'°':tool.value)+'   /   '+list.length+'   ·   '+catalog.length+' model   ·   Avto saqlash';};
  let tool,choice;
  let film;
  if(!home&&!team){
    const first=bar.lastElementChild;
    choice=select(catalog,()=>{remove=false;tool.value='Model';status();});
    tool=select(['Model','Baland','Past','Daryo','Ko‘l','Yo‘l','Maysa'],()=>{remove=false;status();});
    for(const [key,opts] of Object.entries({time:['Tong','Kun','Oqshom','Tun'],weather:['Ochiq','Yomg‘ir','Qor'],goal:['Yetib borish','Qutqarish','Sayohat']}))
      settings[key]=select(opts,val=>{snapshot();data[key]=val;rebuild();save();});
    if(!link)select(['Xarita 1','Xarita 2','Xarita 3','Xarita 4','Xarita 5'],v=>{slot=Number(v.at(-1))-1;load();status();});
    btn('↻ 45°',()=>{yaw=(yaw+Math.PI/4)%(2*Math.PI);status();});
    btn('O‘chirish',()=>{remove=!remove;status();});
    btn('↶',()=>{if(history.length){data=history.pop();rebuild();save();status();}});
    btn('JSON ↓',()=>{
      const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
      const a=document.createElement('a');a.href=url;a.download='waleron-'+(slot+1)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
    });
    btn('JSON ↑',()=>{
      const input=document.createElement('input');input.type='file';input.accept='.json';
      input.onchange=async()=>{
        try{
          const file=input.files[0];if(file.size>160000)throw Error();
          const next=validateMap(JSON.parse(await file.text()),catalog);
          snapshot();data=next;rebuild();save();status();
        }catch{note.textContent='JSON xato. Eski sahna saqlandi.';}
      };input.click();
    });
    btn('PLAY TEST',()=>play());
    film=directorMode({bar,btn,view,note,camera,controls,list,hud,slot:()=>slot});
    while(first.nextElementSibling)toolbar.append(first.nextElementSibling);
    bar.append(toolbar);load();status();
    if(link){
      link.onMap=next=>{
        try{const valid=validateMap(next,catalog);if(playing)stop();data=valid;rebuild();localStorage.setItem(saveKey(),JSON.stringify(data));status();}catch{}
      };
      if(link.map)link.onMap(link.map);else if(link.isHost)save();
    }
  }
  let start,drag=false,look=0,pitch=0,last=0,clock=0,goal,won=false;
  function paint(e){
    mouse.set(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight);
    ray.setFromCamera(mouse,camera);
    if(remove){
      let hit=ray.intersectObject(group,true)[0]?.object;
      while(hit&&hit.parent!==group)hit=hit.parent;
      const i=list.findIndex(a=>a.obj===hit);if(i<0)return;
      snapshot();data.items.splice(i,1);rebuild();
    }else{
      const p=ray.intersectObject(terrain)[0]?.point;if(!p)return;
      const x=Math.round(p.x),z=Math.round(p.z);
      if(tool.value==='Model'){
        if(data.items.length>=300)return;
        snapshot();
        const key=choice.value;
        if(key==='Start'||key==='Finish')data.items=data.items.filter(a=>a[0]!==key);
        data.items.push([key,x,z,yaw]);rebuild();
      }else{
        if(!drag)snapshot();
        const radius=tool.value==='Ko‘l'?5:2;
        for(let i=-radius;i<=radius;i++)for(let j=-radius;j<=radius;j++){
          if(i*i+j*j>radius*radius)continue;
          const at=index(x+i,z+j);
          if(tool.value==='Baland'||tool.value==='Past')data.heights[at]=T.MathUtils.clamp(data.heights[at]+(tool.value==='Past'?-1:1),-10,10);
          else{data.paint[at]=['Maysa','Daryo','Yo‘l','Ko‘l'].indexOf(tool.value);if([1,3].includes(data.paint[at]))data.heights[at]=-1;}
        }
        rebuild();
      }
    }
    save();status();
  }
  view.addEventListener('pointerdown',e=>{
    if(playing){if(team)link.tag(camera);return;}
    start=[e.clientX,e.clientY];drag=false;
    if(!remove&&tool.value!=='Model'&&e.button===0){
      controls.enabled=false;paint(e);drag=true;
    }
  },true);
  view.onpointermove=e=>{
    if(playing&&(document.pointerLockElement===view||e.buttons)){
      look-=e.movementX*.003;pitch=T.MathUtils.clamp(pitch-e.movementY*.003,-1.3,1.3);
    }else if(drag&&e.buttons&&['Daryo','Yo‘l','Maysa'].includes(tool.value))paint(e);
  };
  view.onpointerup=e=>{
    if(playing)return;
    if(start&&!drag&&e.button===0&&Math.hypot(e.clientX-start[0],e.clientY-start[1])<5)paint(e);
    drag=false;controls.enabled=true;
  };
  function key(e){keys[e.code]=e.type==='keydown';if(playing&&e.code==='KeyP'&&!home&&!team)stop();}
  addEventListener('keydown',key);addEventListener('keyup',key);
  const stopBtn=document.createElement('button');stopBtn.textContent='P · Muharrir';stopBtn.hidden=true;
  bar.append(stopBtn);stopBtn.onclick=()=>stop();
  function stop(){
    camera.fov=editorFov;camera.updateProjectionMatrix();
    playing=false;controls.enabled=true;stopBtn.hidden=true;toolbar.hidden=false;toolbar.style.display='flex';
    document.exitPointerLock?.();camera.position.set(22,26,30);controls.target.set(0,0,0);rebuild();status();
  }
  function play(){
    camera.fov=home?56:72;camera.updateProjectionMatrix();
    playing=true;controls.enabled=false;clock=look=pitch=0;won=false;
    toolbar.style.display='none';stopBtn.hidden=home||team;
    const spawn=list.find(a=>a.item[0]==='Start')?.obj.position;
    camera.position.copy(spawn||new T.Vector3(0,0,30));camera.position.y+=1.64;
    goal=list.find(a=>a.item[0]===(data.goal==='Qutqarish'?'NPC':'Finish'))?.obj.position;
    if(!goal){goal=new T.Vector3(0,height(0,-26),-26);const o=model(data.goal==='Qutqarish'?'refugee':'flag');o.position.copy(goal);group.add(o);}
    if(team){camera.position.z=link.team?28:-28;look=link.team?0:Math.PI;}
    if(!home)view.requestPointerLock?.()?.catch(()=>{});
  }
  const birds=[],train=new T.Group();
  function town(){
    data.items=[['Start',0,25,0],['Finish',0,-23,0],['school',0,-30,Math.PI],['farmer',-2,-23,Math.PI],['refugee',2,-23,Math.PI],['doctor',4,-24,Math.PI]];
    for(let i=-4;i<=4;i++){
      data.items.push(['rail',i*10,32,Math.PI/2]);
      for(const side of [-1,1])data.items.push(['pine',side*10,i*7,0]);
      data.items.push([i%2?'farmer':'refugee',i*2,27,0]);
    }
    for(let z=-25;z<32;z++)for(let x=-3;x<=3;x++)data.paint[index(x,z)]=2;
    for(let i=0;i<4;i++){
      const o=model('wagon');o.position.x=i*8.5;o.rotation.y=Math.PI/2;train.add(o);
    }
    const bloom=new T.InstancedMesh(new T.DodecahedronGeometry(1.28),new T.MeshStandardMaterial({color:0xf0a6b8,flatShading:true}),60);
    const bark=new T.InstancedMesh(new T.CylinderGeometry(.16,.26,3,6),new T.MeshStandardMaterial({color:0x654633}),20);
    for(let i=0;i<20;i++){
      const x=(i%2?1:-1)*6,z=-21+Math.floor(i/2)*5;
      bark.setMatrixAt(i,new T.Matrix4().makeTranslation(x,1.5,z));
      for(let j=0;j<3;j++)bloom.setMatrixAt(i*3+j,new T.Matrix4().makeTranslation(x+j-1,3.3+(j%2),z));
    }
    scene.add(bloom,bark,train);for(const o of [bloom,bark])extras.push(o,o.geometry,o.material);
    const wing=new T.BoxGeometry(.65,.05,.18),black=new T.MeshBasicMaterial({color:0x24282c});
    extras.push(wing,black);
    for(let i=0;i<8;i++){
      const bird=new T.Group();
      for(const side of [-1,1]){const a=new T.Mesh(wing,black);a.position.x=side*.29;bird.add(a);}
      scene.add(bird);birds.push(bird);
    }
    for(let i=0;i<Math.min(4,Number(localStorage.getItem('wal_survivors')||2));i++)data.items.push(['NPC',i*2-3,17,Math.PI]);
    rebuild();play();hud.audio.finale();
  }
  if(home)town();
  if(team){
    data.goal='Sayohat';
    for(let i=0;i<14;i++)data.items.push(['cart',i%2?8:-8,i*5-33,i]);
    rebuild();play();link.attach(scene);
  }
  function finish(){
    localStorage.wal_album='1';
    document.exitPointerLock?.();hud.audio.finale();
    const end=document.createElement('section');end.style.cssText='position:absolute;inset:0;display:grid;align-content:center;justify-items:center;gap:20px;background:#131611eb;text-align:center;padding:7%;font:italic 22px Georgia';
    const photos=document.createElement('div');end.append(photos);
    for(let i=0;i<3;i++){
      const src=localStorage.getItem('wal_photo_'+i);
      if(src){const img=new Image();img.src=src;img.style.cssText='width:22vw;border:6px solid #ede6da;filter:sepia(.68)';photos.append(img);}
    }
    for(const text of [localStorage.getItem('waleron_memorial')||'','«Biz g‘alaba uchun kurashdik. Ammo hammamiz ham uyga qaytmadik.»','WALERON WW2','A game by ZS GAMES']){
      const line=document.createElement('div');line.textContent=text;end.append(line);
    }
    const album=document.createElement('button');album.textContent='15 / Toshkent • 1995';album.onclick=()=>reopen('album');end.append(album);
    const back=document.createElement('button');back.textContent='Bosh menyu';back.onclick=()=>bar.firstElementChild.click();end.append(back);root.append(end);
  }
  const dummy=new T.Object3D();
  function tick(t){
    const dt=Math.min(.07,t-last);last=t;clock+=dt;
    rain.visible=data.weather!=='Ochiq';
    if(rain.visible){
      for(let i=0;i<rain.count;i++){
        const wet=data.weather==='Yomg‘ir';
        dummy.position.set(Math.sin(i*8)*38,16-(t*(wet?13:3)+i*.371)%17,Math.sin(i*12)*38);
        dummy.scale.set(1,wet?.65:.06,1);dummy.updateMatrix();rain.setMatrixAt(i,dummy.matrix);
      }
      rain.instanceMatrix.needsUpdate=true;
    }
    if(film?.tick(dt)||!playing)return;
    const p=camera.position;
    if(home){
      train.position.set(Math.min(1,clock/7)*54-65,.16,32);
      birds.forEach((a,i)=>{a.position.set(13*Math.sin(t*.32+i*.8),10+Math.sin(i),-10+Math.sin(i+t*.15)*8);a.children.forEach((o,j)=>o.rotation.z=Math.sin(10*t+i)*(j?1:-1)*.6);});
      if(clock<7){
        camera.position.set(train.position.x+15,5,16);camera.lookAt(train.position.x+14,1,32);
        note.textContent='1945-yil, 9-may. Urush tugadi…';return;
      }
      if(!stat){stat=1;p.set(0,1.64,24);look=pitch=0;}
    }
    camera.rotation.set(pitch,look,0,'YXZ');
    const forward=Number(!!keys.KeyW)-Number(!!keys.KeyS),side=Number(!!keys.KeyD)-Number(!!keys.KeyA);
    const v=new T.Vector3(side,0,-forward).normalize().applyAxisAngle(new T.Vector3(0,1,0),look).multiplyScalar(dt*5);
    const next=p.clone().add(v);next.x=T.MathUtils.clamp(next.x,-39,39);next.z=T.MathUtils.clamp(next.z,-39,39);
    if(!list.some(a=>a.bounds&&a.bounds.containsPoint(next)))p.copy(next);
    p.y=T.MathUtils.damp(p.y,height(p.x,p.z)+1.64,16,dt);
    for(const a of list)if(a.rig){
      a.rig.head.rotation.y=Math.sin(clock)*.24;
      if(home)a.rig.rightShoulderPivot.rotation.z=2+Math.sin(t*5)*.4;
      else{a.obj.position.x=a.item[1]+Math.sin(t)*1.6;a.obj.position.y=height(a.obj.position.x,a.obj.position.z);a.rig.leftHipPivot.rotation.x=Math.sin(t*6)*.31;a.rig.rightHipPivot.rotation.x=-a.rig.leftHipPivot.rotation.x;}
    }
    link?.move(p,look,scene);
    if(team){note.textContent=link.status;return;}
    const dist=p.distanceTo(goal);
    if(!won&&dist<3.4&&data.goal!=='Sayohat'&&(data.goal!=='Qutqarish'||keys.KeyH)){
      won=true;if(home){note.textContent='Uyga xush kelibsan!';setTimeout(()=>{if(root.isConnected)finish();},2300);}
    }
    if(home){
      if(!won)note.textContent=p.z>12?'Safdoshlar • Xayr, do‘stim. Uydagilarga salom ayt!   [WASD]':'Uyga yo‘l • '+Math.ceil(dist)+' m';
      if(Math.floor(clock/3)>stat){stat=Math.floor(clock/3);hud.audio.score(stat,false);}
    }else note.textContent=won?'Vazifa bajarildi!  [P]':data.goal+' • '+(data.goal==='Sayohat'?'WASD':Math.ceil(dist)+' m '+(data.goal==='Qutqarish'?'[H]':''))+'   [P]';
  }
  return {tick,capture:()=>film?.capture(),dispose(){film?.stop();removeEventListener('keydown',key);removeEventListener('keyup',key);if(document.pointerLockElement===view)document.exitPointerLock();link?.leave();}};
}
