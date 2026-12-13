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
  const free=new T.Vector3();
  return {
    free:false,slow:false,
    begin(seconds,portrait){
      this.free=this.slow=false;
      document.body.classList.remove('clean');
      if(video?.state==='recording')video.stop();
      if(!seconds)return;
      if(!window.MediaRecorder||!canvas.captureStream){
        out.textContent='Bu brauzerda video yozish ishlamaydi.';return;
      }
      canvas.width=portrait?540:960;canvas.height=portrait?960:540;
      montage=document.querySelector('#montage').checked;
      lastShot=0;lastEvent=null;remaining=6;
      const pieces=[];
      const stream=canvas.captureStream(24);
      if(!MediaRecorder.isTypeSupported('video/webm')){out.textContent='WebM mavjud emas';return;}
      const recorder=new MediaRecorder(stream,{mimeType:'video/webm',videoBitsPerSecond:3800000});
      video=recorder;
      recorder.ondataavailable=e=>{if(e.data.size)pieces.push(e.data);};
      recorder.onstop=()=>{
        stream.getTracks().forEach(s=>s.stop());
        if(url)URL.revokeObjectURL(url);
        url=URL.createObjectURL(new Blob(pieces,{type:'video/webm'}));
        const link=document.createElement('a');
        link.href=url;link.download='Normandiya.webm';link.textContent='Treylerni saqlash ↓';
        out.replaceChildren(link);document.querySelector('#studio').open=true;
      };
      start=performance.now();length=seconds;previous=-1;
      recorder.start(1000);out.textContent='Yozilmoqda…';
    },
    pause(end){
      if(end&&video&&video.state!=='inactive')video.stop();
      else cut();
    },
    resume(){roll();},
    key(code,camera){
      if(code==='KeyV')this.slow=!this.slow;
      if(code==='KeyH')document.body.classList.toggle('clean');
      if(code==='F8'){this.free=!this.free;free.copy(camera.position);}
    },
    move(camera,keys,dt){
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
      if(t>length-2){
        ctx.fillStyle='#101612';ctx.fillRect(0,0,w,h);
        if(logo.naturalWidth)ctx.drawImage(logo,w/2-96,h/2-135,192,192);
        ctx.fillStyle='#efd39a';ctx.textAlign='center';ctx.font='bold 31px Georgia';ctx.fillText('WALERON  /  WW2',w/2,h/2+105);
      }
      if(t>=length)video.stop();
    }
  };
}
