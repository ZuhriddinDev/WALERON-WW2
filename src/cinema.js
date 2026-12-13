import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

function download(blob,name){
  if(!blob)return;
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}

export class Cinema{
  constructor(game){this.g=game;this.clear();}
  clear(){if(this.active)this.close(false);this.frames=[];this.elapsed=0;this.objects=[];this.known=new Set();}
  track(){
    const g=this.g;
    const add=o=>{if(o&&!this.known.has(o)){this.known.add(o);this.objects.push(o);}};
    for(const u of [...g.soldiers.allies,...g.soldiers.enemies]){
      if(this.known.has(u.group))continue;
      add(u.group);
      if(u.rig)for(const k of ['hips','torso','head','leftKneePivot','rightKneePivot','leftHipPivot','rightHipPivot','leftShoulderPivot','rightShoulderPivot'])add(u.rig[k]);
    }
    for(const v of g.vehicles.vehicles){add(v.mesh);add(v.turret);}
    const w=g.director?.world;
    if(w){
      add(w.story.train);add(w.explore.rig.root);
      for(const v of w.explore.rides)add(v.o);
      for(const a of w.explore.pieces)add(a.o);
    }
  }
  sample(){
    this.track();const c=this.g.camera;
    const data=new Float32Array(this.objects.length*8);
    this.objects.forEach((o,i)=>{
      o.position.toArray(data,i*8);o.quaternion.toArray(data,i*8+3);data[i*8+7]=+o.visible;
    });
    return {data,p:c.getWorldPosition(new T.Vector3()),q:c.getWorldQuaternion(new T.Quaternion()),f:c.fov};
  }
  record(dt){
    this.elapsed+=dt;if(this.elapsed<.08)return;
    this.elapsed-=.08;const f=this.sample(),prev=this.frames.at(-1);
    f.score=(this.g.player.shake||0)*5+(this.g.weapons.isFiringHeld?1:0)+(prev?f.p.distanceTo(prev.p)+f.q.angleTo(prev.q):0);
    this.frames.push(f);
    if(this.frames.length>Math.min(750,Math.max(60,Math.floor(24e6/f.data.byteLength))))this.frames.shift();
  }
  restore(a,b=a,t=0){
    this.objects.forEach((o,i)=>{
      const j=i*8;
      if(j>=a.data.length){o.visible=false;return;}
      o.visible=!!a.data[j+7];
      o.position.fromArray(a.data,j);o.quaternion.fromArray(a.data,j+3);
      if(t&&b.data.length>j){
        o.position.lerp(this.tmp.fromArray(b.data,j),t);
        o.quaternion.slerp(this.q.fromArray(b.data,j+3),t);
      }
    });
  }
  open(photo){
    const g=this.g;
    if(this.active||!this.frames.length||g.director?.shot)return;
    this.vertical=false;this.cut=null;this.live=this.sample();this.active=true;
    this.tmp=new T.Vector3();this.q=new T.Quaternion();this.play=!photo;
    this.cursor=photo?this.frames.length-1:0;this.slow=false;this.mono=false;this.orbit=false;
    this.cam=new T.PerspectiveCamera(g.camera.fov,g.camera.aspect,.05,900);
    this.cam.position.copy(this.live.p);this.cam.quaternion.copy(this.live.q);
    this.weapon=g.weapons.visible;g.weapons.setVisible(false);g.weapons.isFiringHeld=false;
    this.hud=g.hud.elHud.style.visibility;g.hud.elHud.style.visibility='hidden';
    g.keys={};g._exitPointerLock();
    const root=this.root=document.createElement('div');
    root.style.cssText='position:fixed;inset:0;z-index:9999;background:#111;pointer-events:auto';
    root.innerHTML='<canvas style="width:100%;height:100%"></canvas><nav style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center;position:absolute;bottom:4%;width:100%"></nav>';
    document.body.append(root);
    this.surface=root.firstChild;this.ctx=this.surface.getContext('2d',{alpha:false});
    this.surface.width=g.canvas.width;this.surface.height=g.canvas.height;
    this.controls=new OrbitControls(this.cam,this.surface);
    this.free=photo;this.controls.enabled=photo;
    this.controls.target.copy(this.live.p).addScaledVector(this.cam.getWorldDirection(this.tmp),5);
    const nav=root.lastChild;
    const button=(title,fn)=>{
      const b=document.createElement('button');b.textContent=title;b.onclick=fn;
      b.style.cssText='color:#ffe2a7;border:1px solid #9e8146;padding:10px;background:#141812dd;cursor:pointer';nav.append(b);
    };
    const seek=this.seek=document.createElement('input');seek.type='range';seek.min=0;seek.max=this.frames.length-1;seek.value=this.cursor;seek.style.width='78%';nav.append(seek);
    seek.oninput=()=>{this.cursor=+seek.value;this.play=false;};
    button('▶ / Ⅱ',()=>{if(this.cursor>=+seek.max)this.cursor=0;this.play=!this.play;});
    button('¼ ×',()=>this.slow=!this.slow);
    button('Erkin kamera',()=>{
      this.free=!this.free;this.orbit=false;this.controls.enabled=this.free;
      this.controls.target.copy(this.cam.position).addScaledVector(this.cam.getWorldDirection(this.tmp),5);
    });
    button('Kino',()=>{this.orbit=true;this.free=false;this.controls.enabled=false;});
    button('1945',()=>this.mono=!this.mono);
    button('4K PNG',()=>this.shot());
    if(typeof MediaRecorder!=='undefined'&&this.surface.captureStream)button('● WebM',()=>this.video());
    if(window.MediaRecorder&&this.surface.captureStream){
      button('9:16 / 16:9',()=>{
        if(this.rec?.state==='recording')return;
        this.vertical=!this.vertical;
        this.surface.width=this.vertical?720:1280;this.surface.height=this.vertical?1280:720;
        this.surface.style.objectFit='contain';
      });
      for(const sec of [15,30,60])button(sec+'s • Treyler',()=>this.trailer(sec));
    }
    button('Yopish',()=>this.close());
    this.key=e=>{
      if(e.code==='Escape')this.close();
      if(e.code==='KeyH')nav.style.display=nav.style.display==='none'?'flex':'none';
    };
    addEventListener('keydown',this.key);
  }
  video(){
    if(this.rec?.state==='recording'){this.cut=null;this.rec.stop();return;}
    const chunks=[],stream=this.surface.captureStream(30);
    const rec=this.rec=new MediaRecorder(stream,{mimeType:'video/webm'});
    rec.ondataavailable=e=>chunks.push(e.data);
    rec.onstop=()=>{download(new Blob(chunks,{type:'video/webm'}),'WALERON.webm');stream.getTracks().forEach(t=>t.stop());};
    this.cursor=0;this.play=true;rec.start();
  }
  trailer(seconds){
    if(this.rec?.state==='recording'||this.frames.length<2)return;
    const clips=[];
    for(let i=0;i<this.frames.length;i+=38){
      const part=this.frames.slice(i,i+38);
      clips.push({i,n:part.length,score:part.reduce((v,f)=>v+(f.score||0),0)});
    }
    clips.sort((a,b)=>b.score-a.score);
    const stream=this.surface.captureStream(30),chunks=[];
    const ac=new AudioContext(),sink=ac.createMediaStreamDestination();
    stream.addTrack(sink.stream.getAudioTracks()[0]);
    for(let i=0;i<seconds*2;i++){
      const tone=ac.createOscillator(),gain=ac.createGain(),at=ac.currentTime+i*.5;
      tone.frequency.value=[147,220,294,349,131,196,262,330][i%8];
      gain.gain.setValueAtTime(.07,at);gain.gain.exponentialRampToValueAtTime(.0001,at+.49);
      tone.connect(gain).connect(sink);tone.start(at);tone.stop(at+.5);
    }
    const rec=this.rec=new MediaRecorder(stream);
    rec.ondataavailable=e=>chunks.push(e.data);
    rec.onstop=()=>{ac.close();stream.getTracks().forEach(t=>t.stop());download(new Blob(chunks,{type:rec.mimeType}),'WALERON-Trailer.'+(rec.mimeType.includes('mp4')?'mp4':'webm'));};
    this.play=this.free=this.controls.enabled=false;
    this.cut={start:performance.now(),seconds,clips};rec.start();
  }
  draw(dt){
    const g=this.g;
    if(this.play)this.cursor+=dt*(this.slow?.25:1)/.08;
    if(this.cut){
      const {start,seconds,clips}=this.cut;
      const time=(performance.now()-start)/1000,i=Math.floor(time/3),clip=clips[i%clips.length];
      this.cursor=clip.i+Math.min(clip.n-1,(time%3)*(i%3===1?5:12.5));
      this.orbit=i%3!==0;
      this.cut.end=time>=seconds-2;
      if(time>=seconds){this.rec.stop();this.cut=null;this.orbit=false;}
    }
    this.cursor=Math.min(this.frames.length-1,this.cursor);
    this.seek.value=this.cursor;
    const i=Math.floor(this.cursor),a=this.frames[i],b=this.frames[i+1]||a,t=this.cursor-i;
    this.restore(a,b,t);
    if(this.free)this.controls.update();
    else if(this.orbit){
      const phi=this.cursor*.019;
      this.cam.position.set(a.p.x+6*Math.sin(phi),a.p.y+3,a.p.z+6*Math.cos(phi));this.cam.lookAt(a.p);
    }else{
      this.cam.position.lerpVectors(a.p,b.p,t);this.cam.quaternion.slerpQuaternions(a.q,b.q,t);
      this.cam.fov=a.f;this.cam.updateProjectionMatrix();
    }
    g.renderer.render(g.scene,this.cam);
    this.paint(this.ctx);
    if(!this.cut&&this.cursor===this.frames.length-1){
      this.play=false;if(this.rec?.state==='recording')this.rec.stop();
    }
  }
  paint(ctx){
    const {width:w,height:h}=ctx.canvas;
    ctx.filter=this.mono?'grayscale(1) contrast(1.23) sepia(.12)':'none';
    const src=this.g.canvas,sw=Math.min(src.width,src.height*w/h),sh=Math.min(src.height,src.width*h/w);
    ctx.drawImage(src,(src.width-sw)/2,(src.height-sh)/2,sw,sh,0,0,w,h);ctx.filter='none';
    if(this.cut?.end){
      ctx.fillStyle='#0c1317ea';ctx.fillRect(0,0,w,h);ctx.textAlign='center';
      ctx.font='900 '+Math.round(w*.105)+'px Georgia';ctx.fillStyle='#f4d994';ctx.fillText('WALERON',w/2,h*.5);
      ctx.font='bold '+Math.round(w*.032)+'px monospace';ctx.fillText('WW2   /   ZS GAMES',w/2,h*.59);
    }
    if(this.mono){
      ctx.fillStyle='#fff3';for(let i=0;i<2000;i++)ctx.fillRect(Math.random()*w,Math.random()*h,1,1);
      ctx.fillStyle='#080808';ctx.fillRect(0,0,w,.07*h);ctx.fillRect(0,h*.93,w,h*.07);
    }
  }
  shot(){
    const g=this.g,r=g.renderer,size=r.getSize(new T.Vector2()),ratio=r.getPixelRatio(),aspect=this.cam.aspect;
    const canvas=document.createElement('canvas');canvas.width=3840;canvas.height=2160;
    try{
      this.cam.aspect=16/9;this.cam.updateProjectionMatrix();
      r.setPixelRatio(1);r.setSize(3840,2160,false);r.render(g.scene,this.cam);
      this.paint(canvas.getContext('2d'));canvas.toBlob(b=>download(b,'WALERON-4K.png'));
    }finally{
      r.setPixelRatio(ratio);r.setSize(size.x,size.y);this.cam.aspect=aspect;this.cam.updateProjectionMatrix();
    }
  }
  close(resume=true){
    if(this.rec?.state==='recording')this.rec.stop();
    const g=this.g;this.restore(this.live);this.active=false;
    removeEventListener('keydown',this.key);this.controls.dispose();this.root.remove();
    g.hud.elHud.style.visibility=this.hud;g.weapons.setVisible(this.weapon);
    if(resume)g._requestPointerLock();
  }
}
