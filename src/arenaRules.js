export const arenas=['Vokzal','Eski shahar','O‘rmon lageri','Daryo porti','Katta front'];
export const roles=['Karabin','Avtomat','Pulemyot','Snayper','Tank','Artilleriya','Vertolyot'];
export const profiles=[
  [6,36,75,.45],[6.4,21,40,.18],[5,25,58,.22],[5.6,69,115,1.25],
  [9,72,105,1.7],[0,91,172,2.7],[16,34,97,.48]
];
export function layout(index){
  const large=index===4,size=large?205:55,obstacles=[];
  for(let x=-3;x<=3;x++)for(let z=-2;z<=2;z++){
    if((x===0&&z===0)||(x*7+z*3+index)%4===0)continue;
    const scale=large?3.6:1;
    const w=[2.5,4,1,3,4][index],d=[5,3,1,2,5][index];
    obstacles.push([(x*13+Math.sin(z*5+index)*3)*scale,(z*14+Math.cos(x+index)*3)*scale,w*scale,d*scale]);
  }
  const machines=[];
  if(large)for(const s of [-1,1])for(let i=0;i<12;i++)
    machines.push({x:(i-5.5)*12,z:s*148,role:[4,4,5,6][i%4]});
  return {size,obstacles,machines};
}
export function blocked(map,x,z){
  return map.obstacles.some(([a,b,w,d])=>Math.abs(x-a)<w+.45&&Math.abs(z-b)<d+.45);
}
export function clear(map,u,v){
  if(u.role===6||v.role===6)return true;
  const dx=v.x-u.x,dz=v.z-u.z;
  for(const [x,z,w,d] of map.obstacles){
    const a=(x-w-u.x)/(dx||1e-7),b=(x+w-u.x)/(dx||1e-7);
    const c=(z-d-u.z)/(dz||1e-7),e=(z+d-u.z)/(dz||1e-7);
    if(Math.max(0,Math.min(a,b),Math.min(c,e))<Math.min(1,Math.max(a,b),Math.max(c,e)))return false;
  }
  return true;
}
