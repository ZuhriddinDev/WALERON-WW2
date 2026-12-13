import {FieldAtmosphere} from './fieldAtmosphere.js';
import {Explore} from './explore.js';
import * as T from 'three';
import {model} from './lifeModels.js';
import {Story} from './story.js';

const quality={LOW:0,MEDIUM:1,HIGH:2,ULTRA:3};
const times=[
  [0x42465d,0xffb171,1.42],[0x629ed4,0xfff4d8,2.6],[0x627586,0xc4d2d7,1.55],
  [0x39465a,0x92a7ba,1.18],[0x543f55,0xff8c48,1.6],[0x101a32,0x526889,.83]
];
const temp=new T.Object3D();
function matrix(x,y,z,angle=0,size=1,tilt=0){
  temp.position.set(x,y,z);temp.rotation.set(0,angle,tilt);temp.scale.setScalar(size);
  temp.updateMatrix();return temp.matrix;
}

export class LivingWorld{
  constructor(d){
    this.d=d;this.g=d.g;this.root=d.assets;
    const g=this.g,id=g.currentChapter.id;
    this.id=id;this.level=quality[g.hud.quality]??2;
    this.height=g.front.height;this.owned=[];this.chunks=[];this.tick=0;
    this.sun=new T.Color();this.sky=new T.Color();
    this.nextMusic=0;this.beat=0;this.nextSky=8;this.nextTalk=14;this.nextLightning=9;
    this.offset=([6,13].includes(id)?5:id===2?3:id===11?2:0);
    this.makeChunks();
    this.pool=new T.InstancedMesh(this.keep(new T.BoxGeometry(1,1,1)),this.keep(new T.MeshBasicMaterial({color:0x493f34})),128);
    this.keep(this.pool);this.pool.count=0;this.pool.frustumCulled=false;
    this.root.add(this.pool);this.index=0;this.last=new T.Vector3();
    this.leaves=this.batch(new T.OctahedronGeometry(.064,0),0xb2884c,16+this.level*12);
    this.puddles=this.batch(new T.CylinderGeometry(1,1,.025,8),0x65747b,24);
    this.puddles.material.roughness=.17;
    this.wind=new T.Vector2();
    this.story=new Story(this);
    this.scenery();this.explore=new Explore(this);
    this.atmosphere=new FieldAtmosphere(this);
  }

  keep(item){this.owned.push(item);return item;}
  add(key,x,z,angle=0,y=this.height(x,z)){
    const o=model(key);o.position.set(x,y,z);o.rotation.y=angle;this.root.add(o);return o;
  }
  batch(geo,color,count){
    const mesh=new T.InstancedMesh(this.keep(geo),this.keep(new T.MeshStandardMaterial({color,flatShading:true})),count);
    mesh.frustumCulled=false;this.root.add(mesh);return this.keep(mesh);
  }
  solid(x,y,z,w,h,d){
    return this.g.wasm.addCollider(x-w/2,y,z-d/2,x+w/2,y+h,z+d/2,{type:'architecture',materialType:'stone'});
  }
  scenery(){
    const g=this.g,dx=g.player.pos.x,z=g.player.pos.z;
    this.add('sign',dx+6,z-10);
    this.add('flag',dx-6,z-11);
    this.add('bike',dx-7,z-9);
    this.add('motorbike',dx-8,z-12);
    this.add('case',dx+5,z-11);
    this.add('cart',dx-10,z-18);
    this.add('ambulance',dx+10,z-16);
    this.add('doctor',dx+8,z-14,1);
    if(this.id!==13)this.add('balloon',82,-43,0,44);
    const key=['school','hospital','hotel','church','hospital','school','hotel','church','hospital','hotel','church','school','hospital'][this.id-1];
    const x=dx+(dx<0?21:-21),az=g.front.half+11;
    const house=this.add(key,x,az,Math.PI);
    const collider=this.solid(x,house.position.y,az,11,6,7);
    const saved='waleron_ruin_'+this.id;
    const ruin=()=>{
      house.visible=false;g.wasm.setColliderActive(collider,false);
      for(let i=0;i<9;i++){
        const a=x+Math.sin(i*7)*4,b=az+Math.cos(i*3)*2;
        const obj=new T.Mesh(this.d.brick,this.d.dust);
        obj.scale.set(2.7,2,2.1);obj.position.set(a,this.height(a,b)+.32,b);obj.rotation.set(i,i/2,i*.8);this.root.add(obj);
      }
      localStorage.setItem(saved,'1');
    };
    if(localStorage.getItem(saved))ruin();
    else g.mapBuilder.cover.push({structure:true,mesh:house,collider,pos:house.position,onBreak:ruin,landmark:true});
    this.add('farmer',x+6,az+5);
    for(let i=0;i<24;i++){
      const a=(i%2?-1:1)*(4+i%6*3),b=-98+i*11;
      this.puddles.setMatrixAt(i,matrix(a,this.height(a,b)+.025,b,i,.6+i%4*.38));
    }
    this.puddles.instanceMatrix.needsUpdate=true;
  }

  makeChunks(){
    const g=this.g;
    // Stream decoration by tile, retaining shared geometries across unloading.
    const trees=this.id===6||this.id===11;
    for(let row=-2;row<=2;row++)for(const side of [-1,1]){
      const x=side*(60+this.id%4*8),z=row*71;
      const specs=[];
      for(const key of ['pine',trees?'bush':this.id===4||this.id===10?'marsh':'wheat']){
        const count=key==='pine'?(trees?17:6):14+this.level*8;
        const points=[];
        for(let j=0;j<count;j++){
          const a=x+side*(key==='pine'?15:0)+Math.sin(j*13+row)*14;
          const b=z+Math.cos(j*8+this.id)*22;
          const y=this.height(a,b);
          if(y>-.9&&Math.abs(b)<g.front.half-8)points.push([a,y,b,j,.73+.3*Math.sin(j)]);
        }
        if(points.length)specs.push({key,points});
      }
      this.chunks.push({center:new T.Vector3(x,3,z),specs,active:[]});
    }
  }

  stream(t,p){
    const g=this.g;
    if(t>=this.tick){
      this.tick=t+.35;
      for(const c of this.chunks){
        const dist=p.distanceTo(c.center);
        let visible=dist<130+this.level*33;
        // Require three occluded samples before hiding distant vegetation.
        if(visible&&dist>96){
          visible=[-23,0,23].some(offset=>{
            const a=c.center.clone();a.x+=offset;a.y+=6;
            a.sub(p);a.y-=1.6;const d=a.length();a.normalize();
            return !g.wasm.raycastWorld(p.x,p.y+1.6,p.z,a.x,a.y,a.z,d-33);
          });
        }
        const lod=!visible?-1:dist>120?2:dist>64||this.level===0?1:0;
        if(c.lod===lod)continue;
        c.lod=lod;
        for(const mesh of c.active){mesh.removeFromParent();mesh.dispose();}
        c.active=[];
        if(lod<0)continue;
        for(const spec of c.specs){
          const mesh=model(spec.key,lod,spec.points.length);
          spec.points.forEach((a,i)=>mesh.setMatrixAt(i,matrix(...a)));
          this.root.add(mesh);c.active.push(mesh);
        }
      }
    }
    for(const c of this.chunks)c.active.forEach((o,i)=>{
      if(c.lod===2)return;
      c.specs[i].points.forEach((a,j)=>o.setMatrixAt(j,matrix(...a,Math.sin(t*1.5+a[0])*.025)));
      o.instanceMatrix.needsUpdate=true;
    });
  }
  climate(t,dt,p){
    const g=this.g,d=this.d;
    const phase=t/54+this.offset,k=Math.floor(phase)%6;
    const a=times[k],b=times[(k+1)%6],f=phase%1;
    this.sky.setHex(a[0]).lerp(this.sun.setHex(b[0]),f);
    this.sun.setHex(a[1]).lerp(g.sunLight.color.setHex(b[1]),f);
    const u=g.skyDome.material.uniforms;
    u.uZenith.value.copy(this.sky);u.uMid.value.copy(this.sky).lerp(this.sun,.22);
    u.uHorizon.value.copy(this.sun);
    g.sunLight.color.copy(this.sun);
    g.sunLight.intensity=T.MathUtils.lerp(a[2],b[2],f);
    const storm=this.id===11&&p.z<125&&p.z>-64;
    const wet=k===3||(this.id===2&&t<68);
    const snow=this.id===11||g.currentChapter.weather==='snow';
    const weather=snow?'snow':wet?'rain':'ash';
    if(d.weather!==weather){
      d.weather=weather;
      g.wasm.initWeatherParticles((this.level+2)*(weather==='ash'?70:160),44,wet&&!snow?-15:snow?-3:-1.8);
    }
    g.scene.fog.color.lerp(this.sky,.03);
    g.scene.fog.density=T.MathUtils.damp(g.scene.fog.density,storm ? .026:d.fog*(wet?1.45:1),.88,dt);
    if(wet&&!snow&&t>this.nextLightning){
      this.flash=t;this.nextLightning=t+11+Math.random()*13;
      g.audio._noiseBurst(1.9,'lowpass',260,.7,.24,.04,.72,'amb');
    }
    if(t-this.flash<.16)g.sunLight.intensity+=3.4;
    this.puddles.visible=wet&&!snow;
    this.wind.set(Math.cos(t*.072)*2.6,Math.sin(t*.072)*2.1);
    g.vfx.wind=this.wind;
    this.leaves.visible=!snow&&!this.story.underground;
    for(let i=0;i<this.leaves.count;i++){
      const x=(i*7.7+t*1.4)%26-13;
      this.leaves.setMatrixAt(i,matrix(p.x+x,p.y+6-(i*.81+t*.66)%6,p.z-16+Math.sin(i*31)*13,t+i,1,t*2+i));
    }
    this.leaves.instanceMatrix.needsUpdate=true;
    this.pool.visible=snow||wet||this.id===2;
    if(this.pool.visible&&g.player.grounded&&this.last.distanceToSquared(p)>.54){
      this.last.copy(p);
      const driving=g.controlMode==='VEHICLE',yaw=driving?g.activeVehicle.mesh.rotation.y:g.player.yaw;
      const sides=driving?[-1.1,1.1]:[this.index%2 ? .12:-.12];
      for(const s of sides){
        const x=p.x+s*Math.cos(yaw),z=p.z-s*Math.sin(yaw);
        temp.position.set(x,this.height(x,z)+.028,z);temp.rotation.set(0,yaw,0);
        temp.scale.set(driving ? .34:.135,.02,driving?1.14:.32);temp.updateMatrix();
        this.pool.setMatrixAt(this.index++%128,temp.matrix);this.pool.count=Math.min(this.index,128);
      }
      this.pool.instanceMatrix.needsUpdate=true;
    }
    if(snow&&Math.floor(t/2.7)!==this.breath){
      this.breath=Math.floor(t/2.7);
      for(const a of g.soldiers.allies){
        if(a.dead||a.vehicle||a.position.distanceToSquared(p)>21**2)continue;
        const q=a.position;g.wasm.spawnFxParticle(q.x,q.y+1.55,q.z,.1,.27,-.23,.66,.075,3);
      }
    }
  }
  activity(t,p){
    const g=this.g,d=this.d;
    if(t>=this.nextSky){
      this.nextSky=t+62;
      const drop=g.front.point(p.x+5,p.z-21);
      const crate=model('case'),canopy=model('chute');
      this.root.add(crate,canopy);
      d.radio('HQ','Havo yordami • Ta’minot qutisi parashyutda tushmoqda.');
      d.tasks.push({obj:canopy,duration:12,step:r=>{
        crate.position.copy(drop);crate.position.y+=(1-r)*29;
        canopy.position.copy(crate.position);canopy.position.y+=2.3;
        if(r===1)g.mapBuilder.interactables.push({type:'ammo_supply',pos:drop,mesh:crate,radius:3.5});
      }});
      const z=T.MathUtils.clamp(p.z-85,-130,130),x=p.x;
      for(const i of [0,1]){
        const obj=d.model('air_spitfire');
        d.tasks.push({obj,duration:14,step:r=>{
          const a=r*6.28-i*.57;
          obj.position.set(x+88*Math.sin(a),32+13*Math.cos(a*2)+i*3,z+49*Math.cos(a));
          obj.rotation.set(.2*Math.sin(2*a),-a-1.57,.53*Math.sin(a));
          if(i&&r>.18&&r<.8&&Math.floor(r*32)!==obj.userData.trace){
            obj.userData.trace=Math.floor(r*32);
            g.weapons.spawnExternalTracer(obj.position.clone(),new T.Vector3(Math.cos(a),0,-Math.sin(a)),0xffbe54);
          }
        }});
      }
    }
    if(t>this.nextTalk){
      this.nextTalk=t+32;
      const pair=g.soldiers.allies.filter(a=>!a.dead&&!a.vehicle&&!a.mannedEmplacement&&!a.wounded&&a.cachedDist>48).slice(0,2);
      if(pair.length===2){
        for(const a of pair)a.rest=3.2;
        const lost=pair[0].position.distanceTo(p)>74;
        d.radio('FUNK 01',lost?'Sizni ko‘rmayapmiz. Joyingizni bildiring.':'Bir daqiqa nafas olaylik. Hamma joyidami?');
        g.audio.talk(pair[0].position,p,g.player.yaw,lost?'Qayerdasiz?':'Bir daqiqa dam olaylik.');
      }
    }
    if(t>=this.nextMusic){
      const hot=g.player.timeSinceHit<6||g.soldiers.enemies.some(e=>!e.dead&&!e.vehicle&&e.position.distanceToSquared(p)<31**2);
      this.nextMusic=t+(hot ? .55:1.45);
      g.audio.score(this.beat++,hot);
      if(this.beat%4===1){
        const x=p.x+75*Math.sin(t),z=p.z-120;
        g.vfx.spawnExplosion(new T.Vector3(x,this.height(x,z)+1,z),5);
        g.audio.playExplosion(.44,154);
      }
    }
  }
  update(dt){
    const t=this.d.clock,p=this.g.player.pos;
    this.climate(t,dt,p);this.stream(t,p);
    if(!this.story.underground)this.activity(t,p);
    this.story.update(t,p,dt);
    for(const item of this.g.mapBuilder.mines){
      if(!item.visible)continue;
      const unit=this.g.vehicles.vehicles.find(v=>!v.destroyed&&v.drivable&&v.mesh.position.distanceToSquared(item.position)<6);
      if(!unit)continue;
      item.visible=false;
      this.g.triggerExplosion(item.position.clone(),6,145,'field_event');
    }
    this.explore.update(dt);
    this.atmosphere.update(t,p,dt);
  }
  dispose(){
    this.atmosphere.dispose();this.explore.dispose();this.story.dispose();this.g.vfx.wind=null;
    for(const c of this.chunks)for(const m of c.active)m.dispose();
    for(const o of this.owned)o.dispose();
  }
}
