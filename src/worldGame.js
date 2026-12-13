// Shared arcade targets at the station. World coordinates in game units.
export const targets=Array.from({length:7},(_,i)=>[4+(i-3)*3,2+(i%3)*.6,-9-Math.abs(i-3)]);
export function targetHit([x,y,z,yaw],pitch,riding){
  const c=Math.cos(pitch),dx=-Math.sin(yaw)*c,dy=Math.sin(pitch),dz=-Math.cos(yaw)*c;
  return targets.findIndex(([a,b,d])=>{
    const u=a-x,v=b-y,w=d-z,t=u*dx+v*dy+w*dz;
    return t>0&&t<45&&u*u+v*v+w*w-t*t<(riding?1.65:.84);
  });
}
