import {layout,blocked,profiles,clear} from './src/arenaRules.js';
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
export class Match{
  constructor(index,timed,now){
    this.index=index;this.map=layout(index);this.half=index===4?60:10;
    this.limit=timed?0:60;this.end=timed?now+600000:0;this.score=[0,0];this.shots=[];
    this.units=Array.from({length:this.half*2},(_,i)=>{
      const u={i,team:i%2};
      this.spawn(u,now);
      return u;
    });
  }
  spawn(u,now){
    const sign=u.team?-1:1;
    const start=(Math.floor(u.i/2)%10-4.5)*(this.index===4?9:4);
    Object.assign(u,{x:start,z:sign*(this.map.size-6-Math.floor(u.i/20)*4),yaw:u.team?Math.PI:0,
      role:Math.floor(u.i/2)%4,hp:100,ready:now+1200,immune:now+1200,dead:0,seat:null,move:0,side:0,fire:false,enemy:null,pitch:0});
  }
  join(s,now){
    const u=this.units.find(v=>v.team===s.team&&!v.owner);
    if(!u)return false;
    this.release(u);this.spawn(u,now);u.owner=s.id;s.unit=u;return true;
  }
  release(u){
    if(u.seat){u.seat.driver=null;u.seat=null;}
    u.role=Math.floor(u.i/2)%4;
  }
  mount(u){
    if(u.seat){this.release(u);u.hp=Math.min(100,u.hp);return;}
    const seat=this.map.machines.find(m=>Math.hypot(u.x-m.x,u.z-m.z)<6&&
      (!m.driver||(u.owner&&!m.driver.owner&&m.driver.team===u.team)));
    if(!seat)return;
    if(seat.driver){const bot=seat.driver;this.release(bot);bot.hp=Math.min(100,bot.hp);}
    seat.driver=u;u.seat=seat;u.role=seat.role;u.hp=u.role===4?310:170;u.x=seat.x;u.z=seat.z;
  }
  input(s,m,now){
    const u=s.unit;
    if(!u||u.dead||![m.yaw,m.move,m.side].every(Number.isFinite))return;
    u.yaw=m.yaw%(Math.PI*2);u.move=clamp(m.move,-1,1);u.side=clamp(m.side,-1,1);u.fire=m.fire===true;
    u.last=now;
    if(Number.isFinite(m.pitch))u.pitch=clamp(m.pitch,-.85,.85);
    if(!u.seat&&Number.isInteger(m.role)&&m.role>=0&&m.role<4)u.role=m.role;
    if(m.enter&&now>(u.lock||0)){this.mount(u);u.lock=now+600;}
  }
  think(u,now){
    if(u.next>now)return;
    u.next=now+280+u.i%5*47;
    let best=Infinity,target;
    const range=profiles[u.role][2];
    if(!u.seat&&this.index===4&&u.i<24){
      const seat=this.map.machines[(u.team?0:12)+Math.floor(u.i/2)];
      if(!seat.driver){
        const dx=seat.x-u.x,dz=seat.z-u.z;
        if(Math.hypot(dx,dz)<5)this.mount(u);
        else {u.yaw=Math.atan2(-dx,-dz);u.move=1;u.side=0;u.fire=false;return;}
      }
    }
    for(const v of this.units){
      if(v.team===u.team||v.dead||now<v.immune)continue;
      const d=Math.hypot(v.x-u.x,v.z-u.z);
      const rank=d+(d<range&&!clear(this.map,u,v)?80:0)+v.hp*.05;
      if(rank<best){target=v;best=rank;}
    }
    u.enemy=target;u.fire=false;u.move=u.side=0;
    if(!target)return;
    const dx=target.x-u.x,dz=target.z-u.z;
    u.yaw=Math.atan2(-dx,-dz);
    const d=Math.hypot(dx,dz);
    u.fire=d<range&&clear(this.map,u,target);
    u.move=u.fire?(d<13?-.42:.14):1;
    u.side=u.fire?Math.sin(now*.002+u.i)*.67:Math.sin(u.i)*.21;
  }
  step(now,dt){
    if(this.result)return;
    for(const u of this.units){
      if(u.dead){if(now>=u.dead)this.spawn(u,now);continue;}
      if(!u.owner)this.think(u,now);
      else if(now-u.last>450){u.move=u.side=0;u.fire=false;}
      const [speed,damage,range,delay]=profiles[u.role];
      const k=dt*speed/Math.max(1,Math.hypot(u.move,u.side)),c=Math.cos(u.yaw),s=Math.sin(u.yaw);
      const edge=this.map.size-1;
      const x=clamp(u.x+(c*u.side-s*u.move)*k,-edge,edge),z=clamp(u.z-(s*u.side+c*u.move)*k,-edge,edge);
      const prev=u.x+u.z;
      if(!blocked(this.map,x,u.z))u.x=x;
      if(!blocked(this.map,u.x,z))u.z=z;
      if(!u.owner&&u.move&&Math.abs(prev-u.x-u.z)<.03)u.side=u.i%4<2?1:-1;
      if(u.seat){u.seat.x=u.x;u.seat.z=u.z;}
      if(!u.fire||now<u.ready)continue;
      u.ready=now+delay*1000*(u.owner?1:1.42);
      let hit,best=range;
      for(const v of this.units){
        if(v.team===u.team||v.dead||now<v.immune)continue;
        const dx=v.x-u.x,dz=v.z-u.z,d=Math.hypot(dx,dz);
        if(d>best||-dx*s-dz*c<=0||Math.abs(dx*c-dz*s)>(v.role>=4?2.5:.85)+(u.owner?.013:.03)*d)continue;
        if(u.owner){
          const y=(u.role===6?12:0)+(u.role>=4?2.55:1.58)+Math.tan(u.pitch)*d;
          const center=(v.role===6?12:0)+(v.role>=4?1.55:1);
          if(Math.abs(y-center)>(v.role>=4?1.6:1.05))continue;
        }
        if(clear(this.map,u,v)){hit=v;best=d;}
      }
      this.shots.push([u.i,hit?.i??-1]);
      if(!hit||(!u.owner&&Math.random()<.43))continue;
      hit.hp=Math.max(0,hit.hp-damage);
      if(!hit.hp){
        hit.dead=now+3400;this.release(hit);this.score[u.team]++;
        if(this.limit&&this.score[u.team]>=this.limit)break;
      }
    }
    if(this.limit?Math.max(...this.score)>=this.limit:now>=this.end){
      this.result={score:this.score,winner:this.score[0]===this.score[1]?-1:Number(this.score[1]>this.score[0])};
    }
  }
  frame(now){
    const pack=n=>Math.round(n*10);
    return {t:'frame',score:this.score,seconds:this.end?Math.max(0,Math.ceil((this.end-now)/1000)):-1,
      units:this.units.map(u=>[pack(u.x),pack(u.z),Math.round(u.yaw*100),u.hp,u.role,Number(!!u.owner)]),
      machines:this.map.machines.map(m=>[pack(m.x),pack(m.z),m.role,m.driver?.i??-1]),
      shots:this.shots.splice(0),result:this.result};
  }
}
