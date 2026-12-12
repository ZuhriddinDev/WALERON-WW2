import * as T from 'three';
export function lens(w){
  const g=w.g,canvas=g.canvas;
  const layer=document.createElement('div');
  layer.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:3;overflow:hidden';
  const grain=document.createElement('canvas');grain.width=grain.height=128;
  const ctx=grain.getContext('2d'),img=ctx.createImageData(128,128);
  for(let i=0;i<img.data.length;i+=4){
    img.data[i]=img.data[i+1]=img.data[i+2]=Math.random()*255;img.data[i+3]=255;
  }
  ctx.putImageData(img,0,0);
  const texture=document.createElement('div');
  texture.style.cssText='position:absolute;inset:-15%;opacity:.038;background-image:url('+grain.toDataURL()+')';
  layer.append(texture);
  const drops=Array.from({length:19},(_,i)=>{
    const o=document.createElement('i');
    o.style.cssText='position:absolute;left:'+((i*37)%100)+'%;height:'+(9+i%6*3)+'px;width:5px;border-radius:80%;background:linear-gradient(#ceeaff0d,#fff3);box-shadow:inset 1px -1px 2px #121b2366;border-bottom:1px solid #fffa';
    layer.append(o);return o;
  });
  const stain=document.createElement('div');stain.style.cssText='position:absolute;inset:0;background:radial-gradient(ellipse,transparent 42%,#99643788);opacity:0';
  layer.append(stain);document.body.append(layer);
  const dir=new T.Vector3(),light=new T.Vector3();
  let dust=0,next=0,exposure=1,mono=false;
  return {
    dust(){dust=1;},
    tick(t,dt){
      dust=Math.max(0,dust-dt*.55);
      if(t<next)return;
      next=t+.065;
      const scale=g.cameraFX=Number(localStorage.wal_fx??1);
      mono=localStorage.wal_mono==='1';
      layer.style.opacity=scale;
      if(scale){
        texture.style.transform='translate('+Math.floor(Math.random()*18)+'px,'+Math.floor(Math.random()*18)+'px)';
        drops.forEach((o,i)=>{
          o.hidden=w.d.weather!=='rain';
          if(!o.hidden)o.style.transform='translateY('+((t*(4+i%7)+i*71)%113-7)+'vh)';
        });
        stain.style.opacity=dust;
      }
      const indoor=w.story.underground||w.explore.below||g.audio.indoors;
      g.camera.getWorldDirection(dir);light.copy(g.sunLight.position).sub(g.sunLight.target.position).normalize();
      const sun=Math.max(0,dir.dot(light))**16;
      exposure=T.MathUtils.damp(exposure,1+scale*(indoor?.19:sun*.16),3,.065);
      if(!g.player.dead)canvas.style.filter=(mono?'grayscale(1) contrast(1.06) ':'')+(exposure>1.012?'brightness('+exposure.toFixed(2)+')':'');
    },
    dispose(){layer.remove();canvas.style.filter='';}
  };
}
