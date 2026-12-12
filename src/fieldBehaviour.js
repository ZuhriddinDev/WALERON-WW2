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
  if(u.wounded){
    pose(false,true);r.torso.rotation.x=.65;r.head.rotation.x=.5;
    return true;
  }
  if(u.faction!=='axis'||u.isBoss||u.mannedEmplacement)return false;
  if(u.vehicle){
    const v=u.vehicle;
    u.rideTime-=dt;
    p.copy(v.mesh.position);
    if(u.rideTime>0&&!v.destroyed&&!v.playerOccupied)return true;
    v.driver=null;v.combatActive=false;
    u.vehicle=null;u.group.visible=true;
    const side=ai.wasm.resolveEntityMovement(p.x+3.6,p.y+.1,p.z,.42,1.75);
    p.set(side.x,height(side.x,side.z),side.z);
    u.alert=10;
  }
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
    if(u.hp<u.maxHp*.38)u.fear=3;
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
