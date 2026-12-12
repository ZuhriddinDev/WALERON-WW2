import * as T from 'three';
import {prop,loadAtmosphere} from './atmospherePack.js';
import {createWW2Soldier} from './soldierRig.js';
import {model,loadLife} from './lifeModels.js';

function batch(parent,geo,count,color,lit=false){
  const material=lit?new T.MeshStandardMaterial({color,flatShading:true}):new T.MeshBasicMaterial({color});
  const o=new T.InstancedMesh(geo,material,count);o.frustumCulled=false;parent.add(o);return o;
}
const dummy=new T.Object3D();
export function stamp(o,i,x,y,z,w,h,d,r=0,c){
  dummy.rotation.set(0,r,0);dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.updateMatrix();
  o.setMatrixAt(i,dummy.matrix);if(c)o.setColorAt(i,c);
}
export function refresh(o){o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true;}
export function sky(parent,sites,menu=false){
  const n=sites.length;
  const smoke=batch(parent,new T.DodecahedronGeometry(),n*7,0x454144,true);
  const flames=batch(parent,new T.OctahedronGeometry(),n*5,0xffffff);
  const clouds=batch(parent,new T.DodecahedronGeometry(),64,0xddd1bf,true);
  const planes=batch(parent,new T.BoxGeometry(),20,0x343739);
  const shadow=batch(parent,new T.CircleGeometry(1,8).rotateX(-Math.PI/2),5,0x282723);
  shadow.material.transparent=true;shadow.material.opacity=.19;shadow.material.depthWrite=false;
  const colors=[0xff5721,0xff9928,0xffcc65].map(c=>new T.Color(c));
  return {tick(t,p,height,wind=1){
    sites.forEach(([x,y,z,s],j)=>{
      for(let k=0;k<7;k++){
        const a=(k/7+t*.105+j*.18)%1,r=s*(.52+a*2.22)*Math.min(1,(1-a)*5);
        stamp(smoke,j*7+k,x+wind*a*a*7*s+Math.sin(t+j+k)*.26*s,y+s*(1.32+12*a),z+Math.cos(k)*s*.4,r,r*1.24,r,t*.21+k);
      }
      for(let k=0;k<5;k++){
        const r=(.51+.23*Math.sin(t*7+k*4+j))*s;
        stamp(flames,j*5+k,x+Math.sin(k*7)*s*.68,y+r,z+Math.cos(k*2)*s,r*.82,r*2.4,r,t+k,colors[k%3]);
      }
    });
    for(let i=0;i<64;i++){
      const j=i>>2;
      stamp(clouds,i,p.x+((j*53+t*1.6)%240)-120+5*(i%4),34+3*(i%3),p.z+(menu?-88+j%4*12:(j*67)%240-120),13,2+i%3,9,i);
    }
    for(let i=0;i<5;i++){
      const x=p.x+(t*8+(menu?150:68))%330-165-Math.ceil(i/2)*7,z=p.z+(menu?-44:-22)+(i%2?1:-1)*Math.ceil(i/2)*7,y=menu?11:27;
      stamp(planes,4*i,x,y,z,6,.58,.7);
      stamp(planes,4*i+1,x+.6,y,z,1.4,.21,8);
      stamp(planes,4*i+2,x-2.42,y+.41,z,.8,1.15,.23);
      stamp(planes,4*i+3,x-2.35,y,z,.69,.19,2.54);
      stamp(shadow,i,x,height(x,z)+.07,z,4,.01,2);
    }
    for(const o of [smoke,flames,planes,clouds,shadow])refresh(o);
  },dispose(){for(const o of [smoke,flames,planes,clouds,shadow]){o.dispose();o.geometry.dispose();o.material.dispose();}}};
}

export async function menuScene(audio){
  await Promise.all([loadAtmosphere(),loadLife()]);
  const root=document.querySelector('#main-menu'),renderer=new T.WebGLRenderer({antialias:true,alpha:false});
  const view=renderer.domElement;view.id='front-cover';
  view.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:-2';
  root.querySelector('#menu-banner-bg').after(view);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(44,1,.08,185);
  scene.fog=new T.FogExp2(0xc09878,.017);
  const skybox=new T.Mesh(new T.SphereGeometry(146,32,20),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec3 v;void main(){vec3 p=normalize(v);float d=length(p-normalize(vec3(.13,.126,-1.)));vec3 c=mix(vec3(.96,.56,.29),vec3(.09,.18,.25),smoothstep(-.06,.42,p.y));gl_FragColor=vec4(c+vec3(1.,.63,.32)*(.11/(.06+d)+.43*(1.-smoothstep(.052,.055,d))),1.);}'
  }));
  scene.add(skybox,new T.HemisphereLight(0xffecd3,0x685758,1.46));
  const sun=new T.DirectionalLight(0xffb469,3.6);sun.position.set(9,6,-10);scene.add(sun);
  const light=new T.PointLight(0xff7527,11,8);light.position.set(.66,1,1.4);scene.add(light);
  const land=new T.Mesh(new T.PlaneGeometry(240,180),new T.MeshStandardMaterial({color:0x574734}));land.rotation.x=-Math.PI/2;scene.add(land);
  const rig=createWW2Soldier('allied','rifleman');scene.add(rig.root);rig.root.position.set(1.76,0,1.22);rig.root.rotation.y=-2.63;
  rig.rightShoulderPivot.rotation.x=-.12;
  rig.rightElbowPivot.rotation.x=-.27;
  rig.leftElbowPivot.rotation.x=-.35;
  const campfire=batch(scene,new T.OctahedronGeometry(),13,0xffffff);
  const fireColors=[0xff651b,0xffac30,0xffdf73].map(c=>new T.Color(c));
  const sites=[];
  for(let i=0;i<7;i++){
    const a=i*Math.PI*2/7;
    const log=new T.Mesh(new T.CylinderGeometry(.048,.062,.65,6),new T.MeshStandardMaterial({color:0x35261c}));
    log.position.set(.8+Math.cos(a)*.21,.14,1.21+Math.sin(a)*.21);
    log.rotation.set(0,-a,1.17,'YXZ');scene.add(log);
  }
  const radio=document.createElement('div');
  radio.style.cssText='position:absolute;bottom:4%;right:4%;font:bold 11px monospace;letter-spacing:.09em;color:#ffedc5;max-width:42%;text-shadow:0 2px 4px black;transition:opacity 1s';
  root.append(radio);
  for(let i=0;i<22;i++){
    const x=(i-10)*7.5,z=-43-i%4*6;
    prop('ruin_'+(i%25),scene,x,0,z,.19*i,i%3,1);
    if(i%2)sites.push([x,0,z+4,1+i%3*.4]);
  }
  const fx=sky(scene,sites,true);
  for(let i=0;i<34;i++){
    const x=i%2?-9-i*.78:7+i*.91;
    prop('tree_'+(15+i%10),scene,x,0,-(i*13%33),i,0,1);
  }
  const grass=batch(scene,new T.ConeGeometry(.04,.24,4),360,0x887943,true);
  for(let i=0;i<360;i++){
    const x=Math.sin(i*129.4)*6,z=Math.cos(i*751.72)*4-1.15;
    if(Math.abs(x)<2.7&&z>-.6)stamp(grass,i,x,0,z,.25,.26,.25,i);
    else stamp(grass,i,x,.08,z,1,.82+.38*Math.sin(i),1,i);
  }
  refresh(grass);
  for(let i=0;i<14;i++)prop('ground_'+(i%5),scene,Math.sin(i*5.18)*5,.015,-2.1-i*.39,i);
  prop('camp_19',scene,-.78,0,-1.63,-.39);
  const radioBox=model('radio');radioBox.position.set(-.55,.91,-1.51);radioBox.rotation.y=.34;scene.add(radioBox);
  for(const x of [-12,11,34]){
    prop('rail_14',scene,x,0,-16);
    for(let j=0;j<2;j++){
      const line=new T.QuadraticBezierCurve3(new T.Vector3(x,5.86,-16+j*.34),new T.Vector3(x+11.5,3.23,-16+j*.34),new T.Vector3(x+23,5.86,-16+j*.34));
      scene.add(new T.Mesh(new T.TubeGeometry(line,12,.029,3),new T.MeshBasicMaterial({color:0x352820})));
    }
  }
  for(let i=0;i<3;i++)prop('camp_'+(i*5),scene,7+i*5,0,-5,.36);
  const convoy=Array.from({length:3},(_,i)=>{const o=model(i===1?'motorbike':'ambulance');scene.add(o);o.rotation.y=Math.PI/2;return o;});
  prop('person_1',convoy[1],0,.08,0);
  const shade=batch(scene,new T.CircleGeometry(1,10).rotateX(-Math.PI/2),4,0x241e1b);
  stamp(shade,0,2.1,.014,1.48,.67,1,.48);
  let target=0,current=0,beat=-1,prev=-1;
  root.querySelectorAll('.nav-stack button').forEach((o,i)=>{o.onmouseenter=o.onfocus=()=>target=i*.105;});
  return t=>{
    if(document.hidden||root.classList.contains('hidden')||document.querySelector('#operations')||t-prev<.032)return;
    if(!audio.menuAmbienceEnabled)radio.style.opacity='0';
    prev=t;
    if(camera.aspect!==innerWidth/innerHeight||view.width!==Math.min(1600,innerWidth)){
      camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(Math.min(1600,innerWidth),Math.min(1600,innerWidth)/camera.aspect,false);
    }
    current+=(target-current)*.04;
    camera.position.set(.33*Math.sin(t*.16)+current,1.39+.043*Math.sin(t*.33),5.05+.13*Math.sin(t*.21));
    camera.lookAt(current*.5,1.21,-2);
    rig.head.rotation.y=.23*Math.sin(t*.54);rig.torso.rotation.x=.032*Math.sin(t*1.9);
    rig.leftShoulderPivot.rotation.x=-.25-.86*Math.pow(Math.max(0,Math.sin(t*.54)),14);
    convoy.forEach((o,i)=>{o.position.set((t*2.5+25)%74-26-i*8,0,-24);stamp(shade,i+1,o.position.x,.02,-24,2.85,1,1.2);});
    for(let i=0;i<13;i++){
      const r=(.14+.07*Math.sin(i+t*9));
      stamp(campfire,i,.8+Math.sin(i)*.24,r,1.21+Math.cos(i)*.25,r,r*2.55,r,i,fireColors[i%3]);
    }
    light.intensity=8+Math.sin(t*13)*1.23;sun.intensity=3.4+Math.max(0,Math.sin(t*.66))**85*2.1;
    refresh(campfire);refresh(shade);fx.tick(t,camera.position,()=>0);
    if(audio.ctx&&audio.menuAmbienceEnabled&&beat!==Math.floor(t/3)){
      beat=Math.floor(t/3);audio.score(beat,false);
      if(beat%8===0){
        audio.playRadioBeep();
        radio.textContent='◉  HQ  /  '+['Tonggi navbatchilik boshlandi.','Shimoliy yo‘ldan kolonna kelmoqda.','Dala gospitali ishga tayyor.','Vokzalga tibbiy poyezd yetib keldi.'][beat/8%4];
      }
      radio.style.opacity=beat%8<2?'1':'0';
    }
    renderer.render(scene,camera);
  };
}
