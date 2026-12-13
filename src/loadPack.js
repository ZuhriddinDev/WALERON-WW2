import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// Self-contained local GLBs. A stalled request must not block every future room.
export async function fetchPack(path){
  for(let attempt=0;attempt<3;attempt++){
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),15000+attempt*5000);
    try{
      const response=await fetch(path+(attempt?'?retry='+attempt:''),{signal:controller.signal,priority:'high'});
      if(!response.ok)throw Error(String(response.status));
      const bytes=await response.arrayBuffer();
      return await new GLTFLoader().parseAsync(bytes,'/models/life/');
    }catch(error){
      if(attempt===2)throw Error(path,{cause:error});
    }finally{clearTimeout(timer);}
  }
}
