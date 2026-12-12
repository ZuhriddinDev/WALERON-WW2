export const villages=[[-940,170],[-1120,1020],[840,1050],[1440,240],[-460,-1120],[660,-1360]];
export function noise(x,z,seed=0){
  const a=Math.sin(x*31.157+z*79.39+seed*.001)*43758.545;
  return a-Math.floor(a);
}
export function district(x,z){
  if(Math.abs(x)<400&&Math.abs(z)<400)return 'Shahar';
  if(x<-1000&&z<-1000)return 'O‘rmon';
  if(x>1000&&z<-1000)return 'Tog‘lar';
  const i=villages.findIndex(([a,b])=>Math.abs(x-a)<120&&Math.abs(z-b)<120);
  return i<0?'Dasht':'Qishloq '+(i+1);
}
export function ground(x,z){
  if(Math.abs(x)<1500&&Math.abs(z-650)<23&&Math.abs(x)>7&&Math.abs(x-800)>7)return -2;
  const slope=Math.max(0,Math.min(x-1000,-z-1000,300));
  return slope*(.28+.12*Math.sin(x/85)*Math.cos(z/103));
}
export const stops=[-1900,-1350,-650,0,650,1100,1900];
export function railway(time){
  const leg=48,idx=Math.floor(time/leg)%12,phase=time%leg;
  const from=idx<6?idx:12-idx,to=from+(idx<6?1:-1);
  const t=Math.max(0,(phase-12)/36);
  return {z:stops[from]+(stops[to]-stops[from])*t*t*(3-2*t),station:from,wait:Math.max(0,12-phase),next:to};
}
export function weather(s,kind,dt){
  const rain=kind===1,snow=kind===2;
  s.wet=Math.max(0,Math.min(1,s.wet+dt*(rain?.046:-.017)));
  s.snow=Math.max(0,Math.min(1,s.snow+dt*(snow?.035:-.014)));
  s.river=Math.min(.45,Math.max(-.48,s.river+(rain?.025:-.009)*dt));
}
