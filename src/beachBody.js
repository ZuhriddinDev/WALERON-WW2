import * as T from 'three';
import {AssetManager} from './assetManager.js';
import {height,clamp} from './beach.js';

export function body(scene,camera){
  const baseFov=clamp(Number(localStorage.getItem('waleron_fov'))||74,55,100);
  const assets=new AssetManager(),models=[];
  const slots=['wpn_springfield','wpn_bren','wpn_kar98k','wpn_mp40'];
  const names=['Springfield','Bren','Kar98k','MP40'];
  const cube=new T.BoxGeometry(),suit=new T.MeshLambertMaterial(),glove=new T.MeshLambertMaterial({color:0x60422c});
  const group=new T.Group(),hands=new T.Group(),item=new T.Group();
  scene.add(camera,group);camera.add(hands);hands.add(item);
  function block(parent,mat,x,y,z,w,h,d){
    const obj=new T.Mesh(cube,mat);
    obj.position.set(x,y,z);obj.scale.set(w,h,d);parent.add(obj);return obj;
  }
  const legs=[];
  for(const s of [-1,1]){
    const leg=block(group,suit,s*.135,.54,0,.21,.86,.22);
    const boot=block(group,glove,s*.135,.105,-.065,.22,.18,.35);
    legs.push({leg,boot,s});
  }
  block(group,suit,0,1.17,.105,.51,.54,.33);
  const shadow=block(group,new T.MeshBasicMaterial({color:0x171716,opacity:.4,transparent:true}),.32,.018,.1,.48,.014,1.66);
  shadow.rotation.y=.5;
  const left=new T.Group();hands.add(left);
  const sleeve=block(left,suit,-.14,-.124,-.032,.103,.118,.49);
  sleeve.rotation.set(.26,-.49,0);
  block(left,glove,-.025,-.054,-.26,.104,.105,.13);
  block(hands,suit,.098,-.15,.18,.12,.135,.38).rotation.y=.38;
  block(hands,glove,.02,-.089,.03,.105,.14,.12);
  const flare=block(hands,new T.MeshBasicMaterial({color:0xffca68}),0,0,-.7,.07,.07,.18);
  slots.forEach(async(key,i)=>{
    await assets.loadAsset(key);
    const model=assets.cloneAsset(key)?.object;
    if(!model)return;
    const bounds=new T.Box3().setFromObject(model),center=bounds.getCenter(new T.Vector3());
    const length=bounds.max.z-bounds.min.z;
    model.position.sub(center);model.position.z-=Math.max(0,length*.5-.25);
    model.visible=false;item.add(model);models[i]=model;
  });
  let phase=0,wet=false,wipe=0,reload=0,kick=0,breath=0,ads=0,climb=0;
  const capacity=[8,24];
  return {
    heldModel(team){return models[team*2]?assets.cloneAsset(slots[team*2]):null;},
    reset(){this.index=0;this.ammo=capacity.slice();this.low=false;this.aim=false;reload=kick=ads=climb=wipe=phase=breath=0;wet=false;},
    key(code){
      if(code==='KeyZ')this.low=!this.low;
      if(code==='Space'&&!this.low&&!climb)climb=.74;
      if(code==='Digit1'||code==='Digit2'){this.index=Number(code.at(-1))-1;reload=0;}
      if(code==='KeyR'&&!reload&&this.ammo[this.index]<capacity[this.index])reload=1.35;
    },
    use(){
      if(reload||climb)return false;
      if(!this.ammo[this.index]){this.key('KeyR');return false;}
      this.ammo[this.index]--;kick=.15;return true;
    },
    get vault(){return climb>.12&&climb<.67;},
    label(g){return names[g.side*2+this.index]+' '+(reload?'↻':this.ammo[this.index]);},
    draw(g,dt,keys,yaw,hidden,deck,sigh){
      const p=g.player.p,slot=g.side*2+this.index;
      const moving=keys.KeyW||keys.KeyS||keys.KeyA||keys.KeyD;
      const inSea=!deck&&p.z>72&&g.time>=13;
      if(wet&&!inSea)wipe=.8;
      wet=inSea;
      if(reload>0&&(reload-=dt)<=0){reload=0;this.ammo[this.index]=capacity[this.index];}
      climb=Math.max(0,climb-dt);wipe=Math.max(0,wipe-dt);kick=Math.max(0,kick-dt);
      ads+=((this.aim&&!reload&&!hidden?1:0)-ads)*Math.min(1,dt*13);
      const fov=baseFov-ads*18;
      if(Math.abs(camera.fov-fov)>.02){camera.fov=fov;camera.updateProjectionMatrix();}
      group.visible=!hidden&&!this.low&&!inSea;hands.visible=!hidden&&!inSea;
      const h=camera.position.y-1.65;
      group.position.set(p.x,h,p.z);group.rotation.y=yaw;
      shadow.visible=!deck&&p.z<64;
      suit.color.setHex(inSea||wipe?0x303329:g.side?0x4c5353:0x72694b);
      const run=keys.ShiftLeft&&moving;
      phase+=dt*(moving?(run?12:8):0);
      const stride=moving?Math.sin(phase):0;
      if(run&&(breath-=dt)<=0){breath=.79;sigh();}
      for(const {leg,boot,s} of legs){
        leg.rotation.x=stride*s*.43;leg.position.z=-stride*s*.085;
        boot.position.z=-.065-stride*s*.23;
        boot.position.y=.1+Math.max(0,stride*s)*.14-(p.z>14?.036:0);
      }
      if(!hidden)camera.position.y+=Math.abs(stride)*.035+Math.sin(climb/.74*Math.PI)*1.1-(this.low?1.12:0);
      const shock=g.blast?clamp(1-(g.time-g.blast.start),0,1)*clamp(1-Math.hypot(p.x-g.blast.x,p.z-g.blast.z)/20,0,1):0;
      if(!hidden)camera.rotation.z=shock*.06*Math.sin(g.time*15);
      hands.position.set(.215*(1-ads),-.197+ads*.135+stride*.01,-.445+kick*.32);
      hands.rotation.x=kick*.58-Math.sin(reload/1.35*Math.PI)*.75;
      left.position.y=.28*Math.sin(wipe/.8*Math.PI);
      models.forEach((m,i)=>m.visible=i===slot);
      flare.visible=kick>.085;
    }
  };
}
