import * as T from 'three';

export function studio(view){
  const logo=new Image();logo.src='/zs-games-logo.png';
  const out=document.querySelector('#export');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  let start,length,video,url,previous=-1;
  let montage=false,lastShot=0,lastEvent=null,remaining=0,gapStart=0;
  function cut(){
    if(video?.state!=='recording')return;
    video.pause();gapStart=performance.now();
  }
  function roll(){
    if(video?.state!=='paused')return;
    start+=performance.now()-gapStart;video.resume();
  }
  const free=new T.Vector3(),focus=new T.Vector3(),path=[];
  let angle=0,clock=0,curve=null;
  const title=document.querySelector('#sub');
  document.querySelector('#music').onchange=e=>{
    const audio=document.querySelector('#score');
    if(audio.src)URL.revokeObjectURL(audio.src);
    if(e.target.files[0])audio.src=URL.createObjectURL(e.target.files[0]);
  };
  return {
    free:false,slow:false,frozen:false,
    get external(){return this.free||angle!==0;},
    begin(seconds,portrait,sound){
      angle=document.querySelector('#angle').selectedIndex;
      this.frozen=false;clock=0;curve=null;path.length=0;
      const song=document.querySelector('#score');
      if(song.src){
        if(!this.track){
          const src=sound.createMediaElementSource(song);
          this.track=sound.createMediaStreamDestination();
          src.connect(this.track);src.connect(sound.destination);
        }
        song.currentTime=0;song.play().catch(()=>{});
      }
      document.querySelector('#preview').hidden=true;
      this.free=this.slow=false;
      document.body.classList.remove('clean');
      if(video&&video.state!=='inactive')video.stop();
      video=null;
      out.replaceChildren();
      if(!seconds)return;
      if(!window.MediaRecorder||!canvas.captureStream){
        out.textContent='Bu brauzerda video yozish ishlamaydi.';return;
      }
      canvas.width=portrait?540:960;canvas.height=portrait?960:540;
      montage=document.querySelector('#montage').checked;
      lastShot=0;lastEvent=null;remaining=6;
      const pieces=[];
      const stream=canvas.captureStream(24);
      if(song.src&&this.track)stream.addTrack(this.track.stream.getAudioTracks()[0].clone());
      if(!MediaRecorder.isTypeSupported('video/webm')){out.textContent='WebM mavjud emas';return;}
      const recorder=new MediaRecorder(stream,{mimeType:'video/webm',videoBitsPerSecond:3800000});
      video=recorder;
      recorder.ondataavailable=e=>{if(e.data.size)pieces.push(e.data);};
      recorder.onstop=()=>{
        stream.getTracks().forEach(s=>s.stop());
        if(recorder!==video)return;
        if(url)URL.revokeObjectURL(url);
        url=URL.createObjectURL(new Blob(pieces,{type:'video/webm'}));
        const link=document.createElement('a');
        link.href=url;link.download='Normandiya.webm';link.textContent='Treylerni saqlash ↓';
        const preview=document.querySelector('#preview');
        preview.hidden=false;preview.href=url;
        out.replaceChildren(link);document.querySelector('#studio').open=true;
      };
      start=performance.now();length=seconds;previous=-1;
      recorder.start(1000);out.textContent='Yozilmoqda…';
    },
    pause(end){
      document.querySelector('#score').pause();
      if(end&&video&&video.state!=='inactive')video.stop();
      else cut();
    },
    resume(){
      angle=document.querySelector('#angle').selectedIndex;
      const song=document.querySelector('#score');if(song.src)song.play().catch(()=>{});
      roll();
    },
    key(code,camera){
      if(code==='KeyP')this.frozen=!this.frozen;
      if(code==='KeyB'){this.free=false;angle=angle>=6?0:angle+1;}
      if(code==='KeyK')path.push(camera.position.clone());
      if(code==='KeyL'&&path.length>1){
        curve=new T.CatmullRomCurve3(path.slice());clock=0;angle=7;this.free=false;
      }
      document.querySelector('#angle').selectedIndex=angle;
      if(code==='KeyV')this.slow=!this.slow;
      if(code==='KeyH')document.body.classList.toggle('clean');
      if(code==='F8'){this.free=!this.free;free.copy(camera.position);}
    },
    move(camera,keys,dt,g){
      clock+=dt;
      if(angle&&!this.free){
        focus.copy(camera.position);
        const mode=angle===1?[4,5,2,3,6][Math.floor(clock/5)%5]:angle;
        if(mode===7&&curve)camera.position.copy(curve.getPointAt((clock%15)/15));
        else if(mode===4&&g.aircraft)camera.position.copy(g.aircraft.position).addScalar(6);
        else if(mode===5&&g.ship){camera.position.copy(g.ship.position);camera.position.y+=19;}
        else if(mode===6)camera.position.add(new T.Vector3(Math.sin(clock*.5)*9,4,Math.cos(clock*.5)*9));
        else if(mode===3){camera.translateZ(2.5);camera.translateX(.7);camera.position.y+=.4;return;}
        else camera.position.add(new T.Vector3(14,24,20));
        camera.lookAt(focus);return;
      }
      if(!this.free)return;
      camera.position.copy(free);
      camera.translateZ((!!keys.KeyS-!!keys.KeyW)*dt*28);
      camera.translateX((!!keys.KeyD-!!keys.KeyA)*dt*28);
      camera.position.y+=(!!keys.KeyE-!!keys.KeyQ)*dt*16;
      free.copy(camera.position);
    },
    write(game,intro,dt){
      if(montage&&video&&video.state!=='inactive'){
        const t=game.time;
        if(t>=10.5&&lastShot<10.5 || t>=23&&lastShot<23 || t>=40&&lastShot<40 ||
          (game.blast!==lastEvent&&t-lastShot>5) || t-lastShot>15){
          lastEvent=game.blast;lastShot=t;remaining=4.5;
        }
        if(!intro)remaining-=dt;
        else remaining=0;
        if(!intro&&remaining<=0&&previous<length-2){cut();return;}
        roll();
      }
      if(video?.state!=='recording')return;
      const t=(performance.now()-start)/1000;
      if(t-previous<1/25)return;
      previous=t;
      const w=canvas.width,h=canvas.height;
      const scale=Math.max(w/view.width,h/view.height)*(1+.055*(t%5)/5);
      ctx.drawImage(view,(w-view.width*scale)/2,(h-view.height*scale)/2,view.width*scale,view.height*scale);
      if(title.value){
        ctx.fillStyle='#000a';ctx.fillRect(0,h-78,w,52);
        ctx.font='bold 22px system-ui';ctx.fillStyle='white';ctx.textAlign='center';
        ctx.fillText(title.value,w/2,h-45,w-36);
      }
      if(t>length-2){
        ctx.fillStyle='#101612';ctx.fillRect(0,0,w,h);
        if(logo.naturalWidth)ctx.drawImage(logo,w/2-96,h/2-135,192,192);
        ctx.fillStyle='#efd39a';ctx.textAlign='center';ctx.font='bold 31px Georgia';ctx.fillText('WALERON  /  WW2',w/2,h/2+105);
      }
      if(t>=length)video.stop();
    }
  };
}
