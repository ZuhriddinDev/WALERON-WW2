import {test,before,after} from 'node:test';
import {strict as assert} from 'node:assert';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import WebSocket from 'ws';

let server,url;
before(async()=>{
  server=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:'0'},windowsHide:true});
  const [line]=await once(server.stdout,'data');
  url='ws://127.0.0.1:'+String(line).trim().split(' ').at(-1)+'/room';
});
after(()=>server?.kill());

for(const [mode,count] of [['arena',20],['front',120]]){
  test(mode+' real sockets replace bots, late join, side selection and full capacity',async t=>{
    const host=await connect(t,{t:'create',mode,team:1,index:2,timed:true});
    host.send({t:'start'});
    const started=await host.read('start');
    assert.equal(started.index,mode==='arena'?2:4);
    assert.equal(started.unit%2,1);
    const initial=await host.read('frame');
    assert.equal(initial.units.length,count);
    assert.equal(initial.units.filter(u=>u[5]).length,1);
    const guests=await Promise.all(Array.from({length:count-1},()=>connect(t,{t:'join',code:host.code,team:0})));
    const ids=await Promise.all(guests.map(g=>g.read('start').then(m=>m.unit)));
    assert.equal(new Set([started.unit,...ids]).size,count);
    const full=await guests.at(-1).read('frame');
    assert.equal(full.units.filter(u=>u[5]).length,count);
    assert.ok(full.seconds>0);
  });
}

test('invalid room mode is refused without terminating the server',async()=>{
  const socket=new WebSocket(url);
  await once(socket,'open');
  const closed=once(socket,'close');
  socket.send(JSON.stringify({t:'create',mode:['coop']}));
  assert.equal((await closed)[0],1008);
});

async function connect(t,request){
  const socket=new WebSocket(url),inbox=[];
  t.after(()=>socket.terminate());
  socket.on('message',b=>inbox.push(JSON.parse(b)));
  await once(socket,'open');
  const send=m=>socket.send(JSON.stringify(m));
  async function read(type){
    for(let i=0;i<250;i++){
      const idx=inbox.findIndex(m=>m.t===type);
      if(idx>=0)return inbox.splice(idx,1)[0];
      await new Promise(done=>setTimeout(done,8));
    }
    throw Error('Timed out '+type);
  }
  send(request);
  const joined=await read('joined');
  return {...joined,read,send,socket};
}

for(const [mode,capacity] of Object.entries({coop:4,sandbox:4,world:4,team8:16,team16:32})){
  test(mode+' room membership, capacity and state',async t=>{
    const host=await connect(t,{t:'create',mode,chapter:5});
    const team=[host],join={t:'join',code:host.code};
    for(let i=1;i<capacity;i++)team.push(await connect(t,join));
    const peer=team[1];
    assert.equal(team.filter(u=>u.team===1).length,capacity/2);
    const extra=new WebSocket(url);await once(extra,'open');
    extra.send(JSON.stringify(join));
    assert.equal((await once(extra,'close'))[0],1008);
    host.send({t:'start'});await peer.read('start');
    peer.send({t:'state',p:[4,2,4,0],ride:true});
    const state=await host.read('state');
    assert.equal(state.id,peer.id);
    if(mode==='coop'){
      host.send({t:'world',stage:1,units:[[3,4,5,100]]});
      assert.equal((await peer.read('world')).stage,1);
      peer.send({t:'hit',index:1});assert.equal((await host.read('hit')).index,1);
    }else if(mode==='world'){
      assert.equal(state.ride,true);
      peer.send({t:'flash',pitch:0});
      const shot=await host.read('flash');
      assert.equal(shot.hit,3);assert.equal(shot.points,1);
      peer.send({t:'letter',town:3});
      assert.equal((await host.read('map')).map.towns,8);
      assert.equal((await peer.read('map')).map.towns,8);
    }else if(mode==='sandbox'){
      peer.send({t:'map',map:{version:2}});
      assert.equal((await host.read('map')).map.version,2);
    }else{
      host.send({t:'state',p:[0,1,2,0]});
      host.send({t:'tag',id:peer.id});
      assert.deepEqual((await peer.read('tag')).score,[1,0]);
    }
    const gone=once(peer.socket,'close');host.socket.close();await gone;
  });
}

test('quick play joins the same live map and survives the creator leaving',async t=>{
  const packet={t:'quick',mode:'arena',index:1};
  const host=await connect(t,packet),peer=await connect(t,packet);
  assert.equal(host.code,peer.code);
  assert.equal((await peer.read('start')).index,1);
  const other=await connect(t,{...packet,index:2});
  assert.notEqual(other.code,host.code);
  const privateRoom=await connect(t,{...packet,t:'create'});
  assert.notEqual(privateRoom.code,host.code);
  const gone=once(host.socket,'close');host.socket.close();await gone;
  const late=await connect(t,packet);
  assert.equal(late.code,peer.code);
  assert.equal((await late.read('frame')).units.filter(u=>u[5]).length,2);
});

test('co-op recovers the host seat after a dropped connection',async t=>{
  const host=await connect(t,{t:'create',mode:'coop'});
  const peer=await connect(t,{t:'join',code:host.code});
  host.send({t:'start'});await peer.read('start');
  host.socket.terminate();
  const socket=new WebSocket(url);t.after(()=>socket.terminate());
  await once(socket,'open');
  const message=once(socket,'message');
  socket.send(JSON.stringify({t:'resume',token:host.token,code:host.code}));
  assert.equal(JSON.parse((await message)[0]).t,'resumed');
  socket.send(JSON.stringify({t:'world',units:[],stage:2}));
  assert.equal((await peer.read('world')).stage,2);
});
