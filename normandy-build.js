import {build} from 'vite';
import fs from 'node:fs';
async function page(){
  const result=await build({configFile:false,publicDir:false,logLevel:'error',build:{
    write:false,lib:{entry:'src/normandy.js',name:'BeachGame',formats:['iife']}
  }});
  const samples=Object.fromEntries(['boom','diesel'].map(k=>[k,fs.readFileSync('public/foley/'+k+'.ogg','base64')]));
  return fs.readFileSync('normandy.template.html','utf8').replace('/*bundle*/',()=>`window.samples=${JSON.stringify(samples)};${result[0].output[0].code}`);
}
export function normandy(){
  return {name:'standalone-beach',
    configureServer(server){
      server.middlewares.use('/normandy.html',async(req,res,next)=>{
        try{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(await page());}catch(e){next(e);}
      });
    },
    async writeBundle(){fs.writeFileSync('dist/normandy.html',await page());}
  };
}
