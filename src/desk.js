import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {loadLife,model,types} from './lifeModels.js';

function chart(hud){
  const paper=document.createElement('canvas');
  paper.width=1400;paper.height=900;
  const c=paper.getContext('2d');
  c.fillStyle='#728988';c.fillRect(0,0,1400,900);
  const land=(points)=>{
    c.beginPath();
    for(const [x,y] of points)c.lineTo(x,y);
    c.closePath();c.fillStyle='#d5bc88';c.fill();c.strokeStyle='#60432b';c.lineWidth=5;c.stroke();
  };
  land([[130,765],[100,590],[261,570],[304,474],[260,420],[378,390],[466,344],[461,295],[507,288],[510,350],[630,327],[740,347],[762,253],[910,203],[916,110],[1030,110],[981,12],[1400,0],[1400,752],[1160,735],[1110,647],[960,640],[918,563],[818,624],[799,751],[691,776],[671,708],[590,601],[518,550],[529,642],[612,724],[554,753],[478,657],[444,550],[321,592],[283,746]]);
  land([[454,222],[512,117],[702,0],[827,0],[780,176],[665,235],[560,310],[525,220]]);
  land([[219,369],[199,206],[243,169],[259,272],[305,320],[307,361]]);
  land([[124,309],[152,238],[191,273],[178,321]]);
  c.strokeStyle='#4f493747';c.lineWidth=1;
  for(let i=0;i<1400;i+=70){c.beginPath();c.moveTo(i,0);c.lineTo(i,900);c.moveTo(0,i);c.lineTo(1400,i);c.stroke();}
  const pts=[[1170,260],[1050,372],[1180,486],[1045,532],[925,445],[905,297],[778,425],[724,552],[604,452],[490,372],[580,264],[663,351],[620,486]];
  c.beginPath();for(const p of pts)c.lineTo(...p);
  c.setLineDash([16,13]);c.strokeStyle='#883921';c.lineWidth=6;c.stroke();
  c.font='bold 34px monospace';c.textAlign='center';
  pts.forEach(([x,y],i)=>{
    c.beginPath();c.arc(x,y,34,0,7);c.fillStyle=hud.unlockAll||i<hud.unlockedMax?'#9b3528':'#343f3d';c.fill();
    c.fillStyle='#fff1ce';c.fillText(i+1,x,y+12);
  });
  c.font='bold 32px Georgia';c.fillText('W A L E R O N     /     EUROPE',700,854);
  const tex=new T.CanvasTexture(paper);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  return {tex,pts};
}

export async function openDesk(hud,editor=false){
  if(document.querySelector('#operations'))return;
  const root=document.createElement('div');
  root.id='operations';
  root.style.cssText='position:fixed;inset:0;background:#131914;z-index:9000;color:#fff2ce;font:600 15px system-ui;pointer-events:auto';
  const pick=(UZ,EN,RU)=>hud.i18n.pick({UZ,EN,RU});
  const exit=pick('Orqaga','Back','Назад');
  root.innerHTML='<style>#operations nav{position:absolute;inset:16px 2% auto;display:flex;flex-wrap:wrap;align-items:center;gap:9px;z-index:1}#operations button,#operations select,#operations output{font:inherit;letter-spacing:.06em;border:1px solid #ae9860;color:#f7e6bc;background:#15211ef0;padding:12px 16px;cursor:pointer}#operations button:hover{background:#725634}#operations output{position:absolute;bottom:4%;left:50%;transform:translateX(-50%);width:max-content;max-width:85%;text-align:center;pointer-events:none}</style><nav></nav><output>WALERON …</output>';
  document.body.append(root);
  const bar=root.querySelector('nav'),note=root.querySelector('output');
  function btn(name,action){
    const b=document.createElement('button');b.textContent=name;b.onclick=action;bar.append(b);
  }
  let renderer,scene,controls,frame,resize;
  const extras=[];
  function close(){
    cancelAnimationFrame(frame);
    removeEventListener('keydown',keys,true);if(resize)removeEventListener('resize',resize);
    controls?.dispose();
    for(const item of extras)item.dispose();
    renderer?.dispose();renderer?.forceContextLoss();root.remove();
  }
  function keys(e){if(e.code==='Escape'){e.stopImmediatePropagation();close();}}
  addEventListener('keydown',keys,true);
  btn('← '+exit,close);
  function dossier(i=hud.selectedChapterId){close();hud.selectedChapterId=i;hud.openWarRoom();}
  if(!editor)btn(pick('Boblar','Chapters','Главы'),()=>dossier());
  try{await loadLife();}catch{note.textContent='GLB / offline';return;}
  if(!root.isConnected)return;
  scene=new T.Scene();
  const camera=new T.PerspectiveCamera(editor?43:46,1,.05,180);
  renderer=new T.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(1.4,devicePixelRatio));
  const view=renderer.domElement;
  root.append(view);
  resize=()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);};
  resize();addEventListener('resize',resize);
  controls=new OrbitControls(camera,view);
  controls.maxPolarAngle=1.5;controls.enableDamping=true;
  controls.maxDistance=editor?96:7;controls.minDistance=editor?4:1;
  scene.background=new T.Color(editor?0x98adba:0x61778b);
  scene.add(new T.HemisphereLight(0xffefd9,0x51402e,editor?2:1.2));
  const sun=new T.DirectionalLight(0xffdeac,editor?2.25:1.55);
  sun.position.set(3,7,4);scene.add(sun);
  function place(key,x,y,z,yaw=0){
    const o=model(key);o.position.set(x,y,z);o.rotation.y=yaw;scene.add(o);return o;
  }
  function block(x,y,z,w,h,d,color){
    const o=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color}));
    extras.push(o.geometry,o.material);o.position.set(x,y,z);scene.add(o);return o;
  }
  const floor=block(0,-.12,0,editor?80:40,.24,editor?80:40,editor?0x687451:0x503629);
  const ray=new T.Raycaster(),mouse=new T.Vector2();
  let start,click,animate=()=>{};
  view.onpointerdown=e=>start=[e.clientX,e.clientY];
  view.onpointerup=e=>{
    if(!start||Math.hypot(e.clientX-start[0],e.clientY-start[1])>5||e.button!==0)return;
    mouse.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);
    ray.setFromCamera(mouse,camera);click?.();
  };
  if(editor){
    camera.position.set(22,26,30);
    const grid=new T.GridHelper(80,80,0xfac47d,0x535d44);
    grid.position.y=.01;scene.add(grid);extras.push(grid.geometry,grid.material);
    const select=document.createElement('select');
    for(const type of types)select.add(new Option(type,type));bar.append(select);
    let yaw=0,remove=false,preview=false;
    const list=[],history=[],saveKey='waleron_scene_v1';
    function add(item,index=list.length){const [k,x,z,r]=item;list.splice(index,0,{item,obj:place(k,x,.02,z,r)});}
    function save(){localStorage.setItem(saveKey,JSON.stringify(list.map(a=>a.item)));}
    try{for(const a of JSON.parse(localStorage.getItem(saveKey)||'[]').slice(0,300))if(types.includes(a[0]))add(a);}catch{}
    const status=()=>note.textContent=pick('Bosish — joylash  ·  Sudrash — aylantirish','Click to place  ·  Drag to orbit','Щелчок — поставить  ·  Тянуть — вращать')+'    /    '+(remove?pick('O‘chirish','Erase','Удалить'):select.value+'  '+Math.round(yaw*180/Math.PI)+'°')+'    /    '+list.length+'    ·    '+pick('Avtomatik saqlanadi','Auto save','Автосохранение');
    btn('↻ 45°',()=>{yaw=(yaw+Math.PI/4)%(Math.PI*2);status();});
    btn(pick('O‘chirish','Erase','Удалить'),()=>{remove=!remove;status();});
    select.onchange=()=>{remove=false;status();};
    btn('↶',()=>{const h=history.pop();if(!h)return;if(h.restore)add(h.restore,h.index);else list.pop()?.obj.removeFromParent();save();status();});
    btn(pick('Ko‘rish','Preview','Просмотр'),()=>{preview=!preview;grid.visible=!preview;controls.autoRotate=preview;note.hidden=preview;});
    click=()=>{
      if(preview)return;
      if(remove){
        const o=ray.intersectObjects(list.map(a=>a.obj),false)[0]?.object;
        const i=list.findIndex(a=>a.obj===o);
        if(i<0)return;
        history.push({index:i,restore:list.splice(i,1)[0].item});o.removeFromParent();
      }else{
        const p=ray.intersectObject(floor)[0]?.point;
        if(!p||list.length>=300)return;
        history.push({});add([select.value,Math.round(p.x),Math.round(p.z),yaw]);
      }
      save();status();
    };status();
  }else{
    camera.position.set(0,4.1,4.25);controls.target.set(0,1,-.38);
    controls.maxAzimuthAngle=.95;controls.minAzimuthAngle=-.95;controls.enablePan=false;
    const tip=pick('Xaritadan bobni tanlang','Select a chapter on the map','Выберите главу на карте');
    note.textContent=tip;
    for(let i=0;i<22;i++)block(0,.01,i*.33-3.6,11,.04,.32,i%2?0x583c2a:0x664632);
    for(const x of [-4,1.8])block(x,2.6,-3.6,x<0?3:5,.1+5.2,.23,0x36443c);
    for(const y of [.6,4.4])block(-1.6,y,-3.6,2.2,y<1?1.2:1.8,.22,0x374337);
    for(const x of [-2.6,-1.65,-.7])block(x,2.32,-3.45,.1,2.36,.1,0x302219);
    block(-1.65,2.32,-3.45,2.05,.09,.13,0x302219);
    place('table',0,0,0);
    place('cabinet',2.36,0,-3);
    block(6.5,2.6,-3.6,4.5,5.3,.23,0x36443c);
    block(-6.6,2.6,-3.6,2.5,5.3,.23,0x36443c);
    // Field photographs use the player's own chapter views.
    function frameAt(x,y,w,h,paint){
      const card=document.createElement('canvas');card.width=512;card.height=356;
      const c=card.getContext('2d');
      const tex=new T.CanvasTexture(card);tex.colorSpace=T.SRGBColorSpace;
      const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}));
      extras.push(tex,o.geometry,o.material);
      o.position.set(x,y,-3.43);scene.add(o);paint(c,tex);
      return o;
    }
    const fallen=localStorage.getItem('waleron_memorial')||'';
    const plaque=frameAt(-3.75,1.75,1.94,1.45,c=>{
      c.fillStyle='#292621';c.fillRect(0,0,512,356);
      c.lineWidth=8;c.strokeStyle='#b38b48';c.strokeRect(7,7,498,342);
      c.fillStyle='#f8d793';c.font='bold 32px Georgia';c.textAlign='center';
      c.fillText(pick('XOTIRA','MEMORIAL','ПАМЯТЬ'),256,58);
      c.font='24px monospace';
      fallen.split(' • ').slice(-6).forEach((s,i)=>c.fillText(s,256,103+i*39));
    });
    for(let i=0;i<3;i++){
      const photo=localStorage.getItem('wal_photo_'+i);
      const frame=frameAt(.02+i*.17,1.08+i*.68,.84,.59,(c,tex)=>{
        c.fillStyle='#dcc9a7';c.fillRect(0,0,512,356);
        if(photo){
          const image=new Image();
          image.onload=()=>{c.filter='grayscale(1) sepia(.42)';c.drawImage(image,17,16,478,307);tex.needsUpdate=true;};
          image.src=photo;
        }else{
          c.fillStyle='#716048';c.font='bold 36px Georgia';c.textAlign='center';
          c.fillText('W  /  0'+(i+1),256,190);
        }
      });frame.rotation.z=(i-1)*.075;
    }
    place('books',-1.95,1.02,.78);place('paper',-1.94,1.02,.12);
    const radio=place('radio',-1.85,1.02,-.83);
    place('lamp',1.93,1.02,-.41);
    const light=new T.PointLight(0xffa13c,7,7);
    light.position.set(1.75,1.72,-.4);scene.add(light);
    const {tex,pts}=chart(hud);
    const map=new T.Mesh(new T.PlaneGeometry(3.14,2.06),new T.MeshBasicMaterial({map:tex}));
    extras.push(tex,map.material,map.geometry);
    map.position.set(0,1.03,.04);map.rotation.x=-Math.PI/2;scene.add(map);
    const truck=place('ambulance',0,0,-7,Math.PI/2);
    for(let x=-13;x<10;x+=2)place('pine',x,0,-12);
    const drops=new T.InstancedMesh(new T.BoxGeometry(.012,.24,.012),new T.MeshBasicMaterial({color:0xb6cfdf}),160);
    scene.add(drops);extras.push(drops,drops.geometry,drops.material);
    const mat=new T.Matrix4();
    animate=t=>{
      truck.position.x=9-t*1.8%18;light.intensity=7+.23*Math.sin(t*12);
      for(let i=0;i<160;i++)drops.setMatrixAt(i,mat.makeTranslation(-4+i*7.31%5,5-(i*.837+t*6)%5,-4-i%9*.22));
      drops.instanceMatrix.needsUpdate=true;
    };
    const news=()=>{
      hud.audio.playRadioBeep();
      note.textContent='HQ   /   '+hud.i18n.pick(hud.chapters[Math.min(12,hud.unlockedMax-1)].radioIntro);
    };
    btn('Radio',news);
    btn(pick('Xotira','Memorial','Память'),()=>note.textContent=localStorage.getItem('waleron_memorial')||'—');
    click=()=>{
      const hit=ray.intersectObjects([radio,map,plaque])[0];if(!hit)return;
      if(hit.object===radio)return news();
      if(hit.object===plaque){note.textContent=fallen||'—';return;}
      const i=pts.findIndex(([x,y])=>Math.hypot(hit.uv.x*1400-x,(1-hit.uv.y)*900-y)<52);
      if(i>=0)dossier(i+1);
    };
  }
  function loop(ms){
    frame=requestAnimationFrame(loop);controls.update();animate(ms/1000);renderer.render(scene,camera);
  }
  loop(0);
}
