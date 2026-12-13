// Non-combat actions take temporary ownership of locomotion and the rig.
export function fieldBehaviour(ai,u,units,index,dt,player,height){
  const p=u.position, r=u.rig;
  function pose(moving,low=false){
    u.crouching=low;
    ai._animateSoldierRig(u,dt,moving);
  }
  function walk(x,z,speed){
    const d=Math.hypot(x-p.x,z-p.z);
    if(d<.75){pose(false);return;}
    const yaw=Math.atan2(x-p.x,z-p.z);
    u.group.rotation.y=yaw;
    const next=ai.wasm.resolveEntityMovement(p.x+Math.sin(yaw)*speed*dt,p.y+.1,p.z+Math.cos(yaw)*speed*dt,.42,1.75);
    p.set(next.x,height(next.x,next.z),next.z);
    pose(true);
  }
  if(u.waiting){pose(false,true);return true;}
  if(u.rest>0&&u.timeSinceDamaged>3&&u.cachedDist>40&&!u.wounded){
    u.rest-=dt;
    pose(false,true);
    const style=index%4,phase=u.rest*(1.8+style*.15);
    r.hips.position.y=.42+style*.025;
    r.leftHipPivot.rotation.x=-1.32;
    r.rightHipPivot.rotation.x=-1.22-style*.06;
    r.leftKneePivot.rotation.x=1.42;
    r.rightKneePivot.rotation.x=1.2;
    r.head.rotation.y=Math.sin(phase)*.48;
    const friend=units.find(a=>a!==u&&!a.dead&&!a.vehicle&&p.distanceToSquared(a.position)<16);
    if(friend){
      const gesture=index%6;
      r.head.rotation.x=.12*Math.sin(phase*2);
      r.leftElbowPivot.rotation.x=-1-.35*Math.sin(phase+gesture);
      r.leftShoulderPivot.rotation.z=.22+.08*gesture;
    }
    return true;
  }
  if(u.carrier){
    if(!u.carrier.dead&&u.carrier.patient===u){
      pose(false,true);
      u.group.rotation.y=u.carrier.group.rotation.y;
      r.torso.rotation.z=1.33;
      r.hips.position.y=.91;
      r.leftShoulderPivot.rotation.x=.3;
      r.rightShoulderPivot.rotation.x=.4;
      return true;
    }
    u.carrier=null;
  }
  if(u.patient){
    const a=u.patient;
    if(a.dead||a.carrier!==u){u.patient=null;return false;}
    u.evacTime-=dt;
    if(u.evacTime>0&&u.refuge.distanceToSquared(p)>1.8){
      walk(u.refuge.x,u.refuge.z,2.35);
      a.position.copy(p);a.position.y+=.35;
      return true;
    }
    a.hp=Math.min(a.maxHp,a.hp+a.maxHp*.42);
    a.carrier=null;a.bandaged=true;u.patient=null;
    ai.radio?.('Yaradorni xavfsiz joyga olib chiqdik.');
    return false;
  }
  if(u.faction==='allied'&&u.temper==='helper'&&!u.mannedEmplacement&&!u.wounded&&u.hp>u.maxHp*.5){
    const a=units.find(v=>!v.dead&&!v.vehicle&&!v.mannedEmplacement&&!v.wounded&&!v.carrier&&!v.airborne&&!v.bandaged&&v.hp<v.maxHp*.38&&p.distanceToSquared(v.position)<144);
    if(a){
      if(a.position.distanceToSquared(p)>3)walk(a.position.x,a.position.z,3);
      else{
        u.patient=a;a.carrier=u;u.evacTime=6;
        const cover=ai.cover?.find(o=>!o.broken&&o.pos.distanceToSquared(p)>20&&o.pos.distanceToSquared(p)<120);
        u.refuge=cover?cover.pos.clone():p.clone().addScalar(5).setY(p.y);
      }
      return true;
    }
  }
  if(u.wounded){
    pose(false,true);
    const side=index%3-1;
    r.hips.position.y=.18;
    r.leftHipPivot.rotation.x=r.rightHipPivot.rotation.x=-1.42;
    r.leftKneePivot.rotation.x=.26;
    r.rightKneePivot.rotation.x=.38;
    r.torso.rotation.x=-1.25;
    r.torso.rotation.z=side*.28;
    r.head.rotation.x=.46+.08*Math.sin(u.walkPhase);
    r.leftShoulderPivot.rotation.x=-.1;
    r.rightShoulderPivot.rotation.x=-.24;
    return true;
  }
  if(u.faction!=='axis'||u.isBoss||u.mannedEmplacement)return false;
  u.lifeTime=(u.lifeTime||0)+dt;
  u.alert=Math.max(0,(u.alert||0)-dt);
  u.fear=Math.max(0,(u.fear||0)-dt);
  const d=p.distanceTo(player);
  const alone=!units.some(a=>a!==u&&!a.dead&&!a.surrendered&&a.position.distanceToSquared(p)<225);
  if(u.surrendered || (d<15 && alone && u.hp<u.maxHp*.28)){
    if(!u.surrendered)ai.radio?.('Taslim bo‘laman!');
    u.surrendered=true;
    u.weaponRig.visible=false;
    pose(false,true);
    r.leftShoulderPivot.rotation.set(-2.6,0,.45);
    r.rightShoulderPivot.rotation.set(-2.6,0,-.45);
    return true;
  }
  if(u.timeSinceDamaged<.4){
    u.alert=12;
    if(u.hp<u.maxHp*(u.temper==='cautious'?.62:.38))u.fear=u.temper==='steady'?1:3;
  }
  if(u.fear>0){
    const yaw=Math.atan2(p.x-player.x,p.z-player.z);
    walk(p.x+Math.sin(yaw)*8,p.z+Math.cos(yaw)*8,3.7);
    return true;
  }
  if(u.helper){
    const a=u.helper;
    u.waitForAid-=dt;
    if(u.waitForAid>0 && !a.dead && !a.surrendered && !u.bandaged && p.distanceToSquared(a.position)<6){
      pose(false,true);
      return true;
    }
    u.helper=null;
  }
  if(u.hp>u.maxHp*.62 && d>12 && index%2===0){
    const patient=units.find(a=>a!==u&&!a.dead&&!a.surrendered&&!a.vehicle&&a.hp<a.maxHp*.42&&
      (!a.helper||a.helper===u)&&!a.bandaged&&a.timeSinceDamaged>1&&p.distanceToSquared(a.position)<110);
    if(patient){
      if(p.distanceToSquared(patient.position)>4)walk(patient.position.x,patient.position.z,2.6);
      else{
        pose(false,true);r.torso.rotation.x=.52;
        patient.helper=u;patient.waitForAid=.25;
        patient.aid=(patient.aid||0)+dt;
        if(patient.aid>2){
          patient.hp=Math.min(patient.maxHp,patient.hp+patient.maxHp*.34);
          patient.bandaged=true;patient.helper=null;
          ai.radio?.('Yarador safga qaytdi.');
        }
      }
      return true;
    }
  }
  if(!u.guardPost)return false;
  if(d<42&&!u.alert){
    ai.radio?.('Harakat bor! Postdan xabar bering.');
    for(const a of units)if(!a.dead&&a.position.distanceToSquared(p)<625)a.alert=10;
  }
  if(u.alert || d<45 || ai.allies.some(a=>!a.dead&&a.position.distanceToSquared(p)<1600))return false;
  const t=u.lifeTime+index*3;
  if(t%16<9){
    walk(u.guardPost.x+Math.sin(t*.32)*11,u.guardPost.z+Math.cos(t*.32)*10,1.45);
  }else{
    pose(false,index%3===0);
    r.head.rotation.y=Math.sin(t*1.4)*.86;
    r.rightShoulderPivot.rotation.x*=.6;
    r.leftShoulderPivot.rotation.x*=.6;
  }
  return true;
}
