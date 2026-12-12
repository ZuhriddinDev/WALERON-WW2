import * as T from 'three';
export function directorMode({bar,btn,view,note,camera,controls,list,hud,slot}){
  const panel=document.createElement('div');
  panel.style.cssText='display:none;gap:6px;flex-wrap:wrap;align-items:center';
  panel.innerHTML='<input placeholder="Dialog / subtitr" maxlength="90"><input type="number" value="4" min="1" max="30" style="width:54px"> s <select><option>Turish</option><option>Yurish</option><option>Salom</option></select><label><input type="checkbox"> Musiqa</label>';
  const [caption,seconds,music]=panel.querySelectorAll('input'),pose=panel.querySelector('select');
  const key=()=> 'wal_film_'+slot();
  let shots=[],playing=false,elapsed=0,index=0,recorder,context,dest,original,originalTarget,track,first;
  btn('DIRECTOR MODE',()=>{
    shots=JSON.parse(localStorage.getItem(key())||'[]');
    panel.style.display=panel.style.display==='flex'?'none':'flex';
    note.textContent='Kamerani aylantiring va kadr qo‘shing • '+shots.length;
  });
  function button(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=fn;panel.append(b);}
  function store(){localStorage.setItem(key(),JSON.stringify(shots));note.textContent='Kadrlar • '+shots.length;}
  button('+ Kadr',()=>{
    if(shots.length>=60)return;
    shots.push({p:camera.position.toArray(),q:camera.quaternion.toArray(),s:T.MathUtils.clamp(+seconds.value,1,30),line:caption.value,pose:pose.selectedIndex});
    store();
  });
  button('↶ Kadr',()=>{shots.pop();store();});
  function start(record){
    if(!shots.length){note.textContent='Avval + Kadr tugmasini bosing';return;}
    if(record){
      if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)return;
      const canvas=document.createElement('canvas');canvas.width=view.width;canvas.height=view.height;
      context=canvas.getContext('2d');
      const stream=canvas.captureStream(30),blobs=[];
      track=stream.getVideoTracks()[0];
      if(music.checked&&hud.audio.ctx){
        dest=hud.audio.ctx.createMediaStreamDestination();hud.audio.master.connect(dest);stream.addTrack(dest.stream.getAudioTracks()[0]);
      }
      recorder=new MediaRecorder(stream);
      recorder.ondataavailable=e=>blobs.push(e.data);
      recorder.onstop=()=>{
        stream.getTracks().forEach(t=>t.stop());
        const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(blobs,{type:blobs[0]?.type||'video/webm'}));
        a.download='Waleron-studio.webm';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
      };
      recorder.start();
    }
    original=camera.clone();originalTarget=controls.target.clone();
    controls.enabled=false;view.style.pointerEvents='none';bar.style.display='none';
    playing=first=true;index=elapsed=0;
    if(music.checked)hud.audio.score(1,false);
  }
  button('▶ Ko‘rish',()=>start(false));button('WebM ↓',()=>start(true));bar.append(panel);
  function stop(){
    if(!playing)return;
    if(recorder?.state==='recording')recorder.stop();
    if(dest)hud.audio.master.disconnect(dest);
    dest=context=track=null;
    camera.copy(original);controls.target.copy(originalTarget);controls.enabled=true;playing=false;
    view.style.pointerEvents='';bar.style.display='flex';note.textContent='Kadrlar • '+shots.length;
    for(const a of list)if(a.rig){a.rig.rightShoulderPivot.rotation.z=0;a.rig.leftHipPivot.rotation.x=a.rig.rightHipPivot.rotation.x=0;}
  }
  const v=new T.Vector3(),q=new T.Quaternion();
  return {stop,tick(dt){
    if(!playing)return false;
    if(!first)elapsed+=Math.min(dt,.1);
    first=false;
    const a=shots[index],b=shots[index+1]||a,k=T.MathUtils.smoothstep(elapsed,0,a.s);
    camera.position.fromArray(a.p).lerp(v.fromArray(b.p),k);
    camera.quaternion.fromArray(a.q).slerp(q.fromArray(b.q),k);
    note.textContent=a.line;
    for(const entry of list)if(entry.rig){
      const r=entry.rig;
      r.rightShoulderPivot.rotation.z=a.pose===2?2+Math.sin(elapsed*5)*.33:0;
      r.leftHipPivot.rotation.x=a.pose===1?Math.sin(elapsed*7)*.48:0;r.rightHipPivot.rotation.x=-r.leftHipPivot.rotation.x;
    }
    if(elapsed>=a.s){elapsed=0;if(++index>=shots.length)stop();else if(music.checked)hud.audio.score(index,false);}
    return true;
  },capture(){
    if(!playing||!context)return;
    const c=context,w=c.canvas.width,h=c.canvas.height;
    c.drawImage(view,0,0,w,h);
    if(note.textContent){
      c.font='bold '+Math.max(14,h*.036)+'px Georgia';c.textAlign='center';
      c.fillStyle='#000a';c.fillRect(0,h*.86,w,h*.093);c.fillStyle='#fff4dc';c.fillText(note.textContent,w*.5,h*.92,w*.94);
    }
    track?.requestFrame?.();
  }};
}
