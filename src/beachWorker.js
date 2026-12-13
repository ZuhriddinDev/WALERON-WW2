// Return spacing corrections in a transferable buffer. Skip stale or busy ticks.
function compute(){
  self.onmessage=({data})=>{
    const p=new Float32Array(data),n=p.length/3;
    const offset=new Float32Array(n*2);
    for(let i=0;i<n;i++){
      if(!p[i*3+2])continue;
      for(let j=0;j<i;j++){
        if(!p[j*3+2])continue;
        const x=p[i*3]-p[j*3],z=p[i*3+1]-p[j*3+1],d=x*x+z*z;
        if(d>=1)continue;
        const a=Math.sqrt(d),k=(1-a)*.48/(a||1);
        offset[2*i]+=(x||(!a?1:0))*k;offset[2*j]-=(x||(!a?1:0))*k;
        offset[2*i+1]+=z*k;offset[2*j+1]-=z*k;
      }
    }
    self.postMessage(offset.buffer,[offset.buffer]);
  };
}
export function spacing(){
  const url=URL.createObjectURL(new Blob(['('+compute.toString()+')()'],{type:'text/javascript'}));
  const worker=new Worker(url);URL.revokeObjectURL(url);
  let busy=false,current;
  worker.onmessage=({data})=>{
    busy=false;
    const a=new Float32Array(data);
    for(const u of current.units)if(u!==current.player&&u.hp&&!u.riding){
      u.p.x+=a[u.id*2];u.p.z+=a[u.id*2+1];
    }
  };
  return g=>{
    if(busy||g.time<13)return;
    current=g;busy=true;
    const a=new Float32Array(g.units.length*3);
    for(const u of g.units){
      a[u.id*3]=u.p.x;a[u.id*3+1]=u.p.z;a[u.id*3+2]=u.riding?0:u.hp;
    }
    worker.postMessage(a.buffer,[a.buffer]);
  };
}
