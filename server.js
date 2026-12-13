import {targetHit} from './src/worldGame.js';
import {createGzip} from 'node:zlib';
import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {createReadStream,stat} from 'node:fs';
import {resolve,extname,sep} from 'node:path';
import {WebSocketServer} from 'ws';
import {Match} from './match.js';

const root=resolve('dist');
const types={'.js':'text/javascript','.css':'text/css','.html':'text/html; charset=utf-8','.wasm':'application/wasm','.glb':'model/gltf-binary','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.mp3':'audio/mpeg'};
const server=createServer((req,res)=>{
  if(req.url==='/health')return res.end('ok');
  let path;
  try{path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}
  catch{res.writeHead(400);return res.end();}
  const file=resolve(root,'.'+(path==='/'?'/index.html':path));
  if(!file.startsWith(root+sep)||file.includes('\0')||!['GET','HEAD'].includes(req.method)){
    res.writeHead(403);return res.end();
  }
  stat(file,(err,s)=>{
    if(err||!s.isFile()){res.writeHead(404);return res.end();}
    const compress=path.startsWith('/models/life/')&&path.endsWith('.glb')&&/\bgzip\b/.test(req.headers['accept-encoding']||'');
    res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream',
      ...(compress?{'Content-Encoding':'gzip'}:{'Content-Length':s.size}),
      'Vary':'Accept-Encoding','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
    if(req.method==='HEAD')return res.end();
    const input=createReadStream(file).on('error',()=>res.destroy());
    const body=compress?input.pipe(createGzip({level:2})):input;
    res.on('close',()=>{input.destroy();body.destroy();});
    body.on('error',()=>res.destroy()).pipe(res);
  });
});
const rooms=new Map(),caps={coop:4,sandbox:4,world:4,team8:16,team16:32,arena:20,front:120};
const wss=new WebSocketServer({server,path:'/room',maxPayload:96000,verifyClient:({origin,req})=>{
  try{return !origin||new URL(origin).host===req.headers.host;}catch{return false;}
}});
const send=(ws,data)=>{if(ws.readyState===1&&ws.bufferedAmount<240000)ws.send(JSON.stringify(data));};
function broadcast(r,msg,except){for(const u of r.users)if(u!==except)send(u,msg);}
const roster=r=>broadcast(r,{t:'roster',members:[...r.users].map(s=>[s.id,s.team]),score:r.score});
const coords=a=>Array.isArray(a)&&a.length===4&&a.every(n=>Number.isFinite(n)&&Math.abs(n)<5000);
wss.on('connection',s=>{
  if(wss.clients.size>256)return s.close(1013);
  s.id=randomBytes(6).toString('hex');s.missed=0;s.on('pong',()=>s.missed=0);
  s.on('error',()=>s.terminate());
  let r,last=0,start=Date.now(),count=0;
  s.on('message',raw=>{
    const now=Date.now();
    if(now-start>1000){start=now;count=0;}
    if(++count>70)return s.close(1008);
    let m;try{m=JSON.parse(raw);}catch{return s.close(1007);}
    if(!m||typeof m!=='object')return;
    if(!r){
      if(m.t==='resume'){
        const room=rooms.get(m.code);
        const prev=room?.mode==='coop'&&room.running&&typeof m.token==='string'&&[...room.users].find(u=>u.token===m.token);
        if(!prev)return s.close(1008,'Room missing');
        r=room;clearTimeout(prev.expire);
        r.users.delete(prev);r.users.add(s);
        s.id=prev.id;s.team=prev.team;s.token=prev.token;
        prev.terminate();
        send(s,{t:'resumed'});roster(r);return;
      }
      const quick=m.t==='quick'&&['arena','front'].includes(m.mode);
      const index=m.mode==='front'?4:Number.isInteger(m.index)&&m.index>=0&&m.index<4?m.index:0;
      if(quick)r=[...rooms.values()].find(room=>room.public&&room.index===index&&room.timed===(m.timed===true)&&!room.match.result&&room.users.size<caps[room.mode]);
      if(!r&&(quick||m.t==='create')&&typeof m.mode==='string'&&Object.hasOwn(caps,m.mode)&&rooms.size<64){
        let code;do{code=randomBytes(4).toString('hex').toUpperCase();}while(rooms.has(code));
        r={code,mode:m.mode,chapter:Number.isInteger(m.chapter)&&m.chapter>=1&&m.chapter<=13?m.chapter:1,users:new Set(),score:[0,0],host:s.id};
        if(r.mode==='world'){
          const w=m.world;
          r.map={seed:Number.isInteger(w?.seed)&&w.seed>0&&w.seed<=4294967295?w.seed:parseInt(code,16),
            towns:Number.isInteger(w?.towns)?w.towns&63:0,bridge:w?.bridge===true,civilians:w?.civilians===true};
        }
        if(['arena','front'].includes(r.mode)){
          r.index=index;r.public=quick;
          r.timed=m.timed===true;
          if(quick){r.match=new Match(index,r.timed,now);r.running=true;}
        }
        rooms.set(code,r);
      }else if(m.t==='join'&&typeof m.code==='string')r=rooms.get(m.code);
      if(!r||r.match?.result||r.users.size>=caps[r.mode]||r.running&&r.mode==='coop'){
        const why=!r?(m.t==='join'?'Room missing':'Unavailable'):r.match?.result?'Finished':r.users.size>=caps[r.mode]?'Full':'Already started';
        r=null;return s.close(1008,why);
      }
      s.team=[...r.users].filter(u=>u.team===0).length>r.users.size/2?1:0;
      if(r.index!=null){
        if(m.team===1||m.team===0)s.team=m.team;
        if([...r.users].filter(u=>u.team===s.team).length>=caps[r.mode]/2)s.team=1-s.team;
        if(r.match)r.match.join(s,now);
      }
      r.users.add(s);
      if(r.mode==='coop')s.token=randomBytes(24).toString('hex');
      send(s,{t:'joined',token:s.token,id:s.id,host:r.host,code:r.code,team:s.team,mode:r.mode,chapter:r.chapter});
      roster(r);
      if(r.running)send(s,{t:'start',map:r.map,index:r.index,unit:s.unit?.i});
      return;
    }
    if(m.t==='start'&&s.id===r.host&&!r.running&&(r.mode!=='coop'||r.users.size>=2)){
      r.running=true;
      if(r.index!=null){
        r.match=new Match(r.index,r.timed,now);
        for(const u of r.users){r.match.join(u,now);send(u,{t:'start',unit:u.unit.i,index:r.index});}
      }else broadcast(r,{t:'start',map:r.map});
      return;
    }
    if(r.mode==='sandbox'&&m.t==='map'&&m.map&&now-(s.edit||0)>60){
      s.edit=now;r.map=m.map;broadcast(r,{t:'map',map:r.map},s);return;
    }
    if(!r.running)return;
    if(r.match&&m.t!=='voice'){
      if(m.t==='input')r.match.input(s,m,now);
      return;
    }
    if(r.mode==='world'&&m.t==='letter'&&Number.isInteger(m.town)&&m.town>=0&&m.town<6){
      const bit=1<<m.town;
      if(!(r.map.towns&bit)){r.map.towns|=bit;broadcast(r,{t:'map',map:r.map});}
    }
    if(m.t==='state'&&coords(m.p)&&now-last>=48){
      last=now;s.p=m.p;
      s.ride=r.mode==='world'&&m.ride===true;
      broadcast(r,{t:'state',id:s.id,p:s.p,team:s.team,ride:s.ride},s);
    }
    if(r.mode==='world'&&m.t==='flash'&&s.p&&Number.isFinite(m.pitch)&&now-(s.flash||0)>(s.ride?700:180)){
      s.flash=now;
      const pitch=Math.max(-1.5,Math.min(1.5,m.pitch));
      const hit=targetHit(s.p,pitch,s.ride);
      r.targets??=Array(7).fill(0);
      const scored=hit>=0&&now>=r.targets[hit];
      if(scored){r.targets[hit]=now+3000;r.points=(r.points||0)+1;}
      broadcast(r,{t:'flash',p:s.p,pitch,ride:s.ride,hit:scored?hit:-1,points:r.points||0});
    }
    if(m.t==='voice'&&typeof m.data==='string'&&m.data.length<32000&&now-(s.voice||0)>180){
      s.voice=now;broadcast(r,{t:'voice',data:m.data},s);
    }
    if(r.mode==='coop'){
      if(s.id===r.host&&m.t==='world'&&Array.isArray(m.units)&&m.units.length<=180&&m.units.every(coords)){
        broadcast(r,{t:'world',units:m.units,stage:m.stage,exit:m.exit,done:!!m.done},s);
      }
      if(s.id!==r.host&&m.t==='hit'&&Number.isInteger(m.index)&&now-(s.hit||0)>90){
        s.hit=now;const host=[...r.users].find(u=>u.id===r.host);if(host)send(host,{t:'hit',index:m.index});
      }
    }
    if(r.mode.startsWith('team')&&m.t==='tag'&&s.p&&now-(s.tag||0)>400&&now>(s.wait||0)){
      s.tag=now;
      const u=[...r.users].find(a=>a.id===m.id&&a.team!==s.team);
      if(!u?.p||now<(u.wait||0)||Math.hypot(u.p[0]-s.p[0],u.p[2]-s.p[2])>55)return;
      u.wait=now+1800;r.score[s.team]++;
      broadcast(r,{t:'tag',id:u.id,score:r.score});
      if(r.score[s.team]>=25){r.running=false;broadcast(r,{t:'win',team:s.team});r.score=[0,0];}
    }
  });
  s.on('close',code=>{
    if(!r||!r.users.has(s))return;
    if(r.running&&r.mode==='coop'&&code===1006){
      s.expire=setTimeout(drop,90000);s.expire.unref();return;
    }
    drop();
  });
  function drop(){
    if(!r.users.delete(s))return;
    if(s.unit){s.unit.owner=null;s.unit.next=0;}
    if(r.public&&r.users.size&&s.id===r.host)r.host=r.users.values().next().value.id;
    if(s.id===r.host){rooms.delete(r.code);for(const u of r.users)u.close(1000,'Host left');}
    else roster(r);
  }
});
setInterval(()=>{for(const s of wss.clients){if(++s.missed>3)s.terminate();else s.ping();}},30000).unref();
setInterval(()=>{
  const now=Date.now();
  for(const r of rooms.values()){
    if(!r.match||r.match.result)continue;
    r.match.step(now,.1);
    const packet=JSON.stringify(r.match.frame(now));
    for(const u of r.users)if(u.readyState===1&&u.bufferedAmount<64000)u.send(packet);
  }
},100).unref();
server.listen(Number(process.env.PORT||8080),'0.0.0.0',()=>console.log('WALERON',server.address().port));
