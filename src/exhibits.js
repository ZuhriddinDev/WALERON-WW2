import * as T from 'three';

export function gallery({scene,extras,block},data){
  const entries=Object.entries(data.issues);
  function frame(x,y,z,w,h,draw){
    const canvas=document.createElement('canvas');canvas.width=360;canvas.height=240;
    const ctx=canvas.getContext('2d');
    const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
    const plane=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}));
    block(x,y,z-.07,w+.12,h+.12,.1,0x794828);
    extras.push(tex,plane.geometry,plane.material);scene.add(plane);plane.position.set(x,y,z);
    ctx.fillStyle='#e8dcbf';ctx.fillRect(0,0,360,240);ctx.textAlign='center';
    draw(ctx,tex);
  }
  for(let i=0;i<13;i++){
    const id=i+1,x=(i-6)*2.12;
    frame(x,2.95,-9.78,1.96,1.31,(c,tex)=>{
      c.fillStyle='#302a21';c.font='bold 25px Georgia';c.fillText('№ '+id,180,215);
      const src=localStorage.getItem('wal_issue_'+id);
      if(src){
        const im=new Image();im.onload=()=>{c.filter='sepia(.78)';c.drawImage(im,10,10,340,170);tex.needsUpdate=true;};im.src=src;
      }
    });
    if(entries.some(([k])=>+k===id)){
      const medal=new T.Mesh(new T.CylinderGeometry(.21,.21,.05,12),new T.MeshStandardMaterial({color:0xf0bb56,metalness:.38}));
      medal.position.set(x,1.43,-9.62);medal.rotation.x=Math.PI/2;scene.add(medal);
      extras.push(medal.geometry,medal.material);block(x,1.78,-9.68,.23,.55,.06,0x943c27);
    }
  }
  Object.values(data.crew).slice(0,12).forEach((b,i)=>{
    frame((i-5.5)*2.12,4.65,-9.78,1.93,1.28,(c)=>{
      c.fillStyle='#696349';c.beginPath();c.ellipse(180,177,106,42,0,Math.PI,2*Math.PI);c.fill();
      c.fillStyle=['#ba8859','#cc9965','#dbac7b'][i%3];c.beginPath();c.ellipse(180,101,43+i%7,52,0,0,7);c.fill();
      c.fillStyle='#494732';c.fillRect(118,62,124,18);c.fillRect(134,35,92,35);
      c.fillStyle='#483324';for(const x of [164,195])c.fillRect(x,94,6,6);
      c.fillRect(170,126,20,3);c.font='bold 26px Georgia';c.fillText(b.name,180,215);
    });
  });
}

export function household({block,place,extras,scene},spot,say,objects,sound){
  const frame=block(-9,1.6,-6,2,2,.16,0x523d31);
  const pane=block(-9,1.6,-5.87,1.86,1.86,.07,0x76a8b4);
  frame.material.wireframe=true;
  let opened=false;
  spot(-9,-6,'Deraza',()=>opened=!opened);
  objects.push(()=>{pane.rotation.y=T.MathUtils.lerp(pane.rotation.y,opened?1.43:0,.13);pane.position.x=-10+Math.cos(pane.rotation.y);pane.position.z=-5.87+Math.sin(pane.rotation.y);});
  block(0,1.85,-8,1.14,1.14,.24,0xe5d4a8);
  const hand=block(0,1.85,-7.85,.055,.91,.03,0x4f3925);
  spot(0,-8,'Soat +1',()=>{hand.rotation.z-=Math.PI/6;sound(930,0,.09);});
  place('table',-9,0,-1);block(-9,1.05,-1,.5,.22,.41,0x2a2721);block(-9,1.31,-1,.64,.12,.19,0x251a16);
  spot(-9,-1,'Telefon',()=>{sound(470);say('— Alo, ovozingiz eshitilyapti. Uyda hamma sizni kutmoqda.');});
  const bucket=new T.Mesh(new T.CylinderGeometry(.34,.27,.56,10,1,true),new T.MeshStandardMaterial({color:0x707e7e,side:T.DoubleSide}));
  scene.add(bucket);extras.push(bucket.geometry,bucket.material);bucket.position.set(6,.28,10);
  const water=block(6,.46,10,.42,.03,.42,0x5d9ab3);water.visible=false;
  spot(6,10,'Chelak',()=>{water.visible=!water.visible;say(water.visible?'Chelak to‘ldi':'Chelak bo‘sh');});
}
