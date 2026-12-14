import {Vehicle,SeekBehavior,Vector3} from 'yuka';

export const bounds={west:-2500,east:2500,north:-4000,south:1000};
export const height=z=>Math.max(-1,Math.min(18,(64-z)*.047+Math.max(0,Math.min(83,20-z))*.146));
export const landing=t=>Math.max(64,116-t*4);
export const distance=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
export const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));

export class Beach {
  constructor(side,seconds=600,size=50,map=0,difficulty=0,weather=0){
    size=[20,30,40,50].includes(size)?size:50;
    this.size=size;
    this.seed=Math.floor(Math.random()*2147483647);
    this.offset=Math.floor(Math.random()*25)-12;
    this.weatherPhase=Math.random()*Math.PI*2;
    this.walked=0;
    this.savedIds=new Set();
    this.ruins=new Set();
    this.initialRuins=new Set();
    this.road=Math.random()<.5?-1:1;
    this.incident=35+Math.random()*60;
    this.map=map;
    this.weather=weather;
    this.difficulty=difficulty;
    this.stage=0;
    this.scars=[];
    this.radio='';
    this.goals=[
      {x:0,z:-74,name:'Bunker '+['A','B','C','B','A'][map]},
      {x:[-235,180,280,-170,245][map],z:-405,name:['Zavod','Ferma','Port ombori','Vokzal','Ko‘prik'][map]},
      {x:[410,-550,660,-580,620][map],z:-1450,name:'Fransuz qishlog‘i'}
    ];
    this.goal=this.goals[0];
    this.side=side;
    this.time=0;
    this.seconds=seconds;
    this.capture=0;
    this.nextBlast=17;
    this.blast=null;
    this.left=[size,size];
    this.tick=0;
    this.squads=Array.from({length:size/5},()=>({live:10,focus:null}));
    this.support=Array.from({length:8},(_,i)=>({
      team:i%2,post:i>=6,p:new Vector3((Math.floor(i/2)-1.5)*30,0,i%2?-65:58),
      cool:18+i*2
    }));
    this.units=Array.from({length:size*2},(_,id)=>{
      const team=id>=size?1:0,slot=id%size,lane=Math.floor(slot/10);
      const x=this.offset+(lane-(size/10-1)/2)*12+(slot%2-.5)*1.6;
      const z=team?-76+slot%10*5:116+Math.floor(slot%10/2)*1.3;
      const bot=new Vehicle();
      bot.position.set(x,0,z);
      bot.maxSpeed=2.9+slot%7*.21;
      bot.maxForce=10;
      const goal=new Vector3();
      bot.steering.add(new SeekBehavior(goal));
      const split=(lane+1)%2;
      const reserve=team&&slot%10>=6+split?(slot%10>=8+split?2:1):0;
      if(reserve)bot.position.set(this.goals[reserve].x+x*.5,0,this.goals[reserve].z+(slot%10%2)*4-2);
      return {temper:Math.random(),reserve,rest:0,fear:0,stamina:1,id,team,bot,p:bot.position,goal,x,z,hp:100,cool:slot%13*.13,post:team&&slot%10===0};
    });
    this.player=this.units[side*size+Math.floor(size/20)*10+(side?4:0)];
  }
  say(message){
    if(this.until>this.time)return;
    this.radio=message;this.until=this.time+4;
  }
  hit(u,damage){
    if(this.winner!==undefined||u.hp<=0)return;
    u.wound=this.time;
    u.hp=Math.max(0,u.hp-damage);
    if(u.hp)return;
    u.fell=this.time;
    for(const v of this.units)if(v.team===u.team&&v.hp&&distance(v.p,u.p)<36){
      v.fear=this.time+1.6;this.say('Safdoshimizni yo‘qotdik…');
    }
    u.thrown=damage>=22&&damage!==52;
    this.squads[Math.floor(u.id/10)].live--;
    if(this.operation){
      this.left[u.team]--;
      u.rejoin=this.time+(u===this.player?3:24+u.id%12);
      if(u===this.player)this.say('Safga qaytish · 3 s');
      return;
    }
    if(!--this.left[u.team])this.winner=1-u.team;
    else if(u===this.player)this.player=this.units.find(v=>v.team===u.team&&v.hp>0);
  }
  step(dt,fx){
    if(this.winner!==undefined)return;
    this.time+=dt;
    this.tick++;
    if(this.time>=this.incident){
      const truck=this.support[Math.floor(Math.random()*6)];
      truck.destroyed=true;
      this.road*=-1;
      this.incident=Infinity;
      this.say('Transport to‘xtadi. Aylanma yo‘l ochildi.');
    }
    if(this.time>23&&!this.drop){
      this.drop={x:-19,z:18};
      this.say('Ta’minot qutisi qirg‘oqqa tushmoqda.');
      this.paras=this.units.filter(u=>u.team===0&&u.hp&&u!==this.player&&!u.riding).slice(-3);
      this.paras.forEach((u,i)=>{u.p.set(-26+i*3,0,21);u.chute=32+i;});
    }
    if(this.time>49&&!this.pilot&&!this.airLosses?.[1]){
      this.pilot={x:28,z:-36};this.say('Uchuvchi yordam kutmoqda. F bilan qutqaring.');
    }
    if(this.stage<=(this.operation?3:0)&&this.time>=this.nextBlast){
      this.nextBlast=this.time+6+Math.random()*6;
      const gun=this.units.find(u=>u.post&&u.hp);
      const front=this.units.filter(u=>!u.team&&u.hp&&u.p.z>-42);
      if(gun&&front.length){
        const v=front[Math.floor(Math.random()*front.length)];
        this.blast={x:v.p.x+Math.random()*8-4,z:v.p.z+Math.random()*8-4,start:this.time};
        for(const u of front)if(distance(u.p,this.blast)<20)this.hit(u,22);
        if(this.winner!==undefined)return;
      }
    }
    for(const a of this.support){
      if(a.destroyed)continue;
      if(this.stage>(this.operation?3:0) && !a.post){
        a.p.x+=clamp(this.goal.x+(a.team?18:-18)+a.p.z%7-a.p.x,-dt*6,dt*6);
        a.p.z+=clamp(this.goal.z+22-a.p.z,-dt*6,dt*6);
      }else if(!a.post&&this.time>14)a.p.z=a.team?-65+Math.min(30,(this.time-14)*.6):58-Math.min(104,(this.time-14)*1.15);
      if(this.time<a.cool)continue;
      a.cool=this.time+10+Math.random()*9;
      const candidates=this.units.filter(u=>u.hp&&u.team!==a.team&&u.reserve<=this.stage&&distance(u.p,a.p)<175**2);
      const target=candidates[Math.floor(Math.random()*candidates.length)];
      if(!target)continue;
      fx?.(a,target);
      this.blast={x:target.p.x,z:target.p.z,start:this.time};
      for(const v of candidates)if(distance(v.p,target.p)<8)this.hit(v,26);
      if(this.winner!==undefined)return;
    }
    if(this.blast&&this.blast!==this.scars.at(-1)){
      this.scars.push(this.blast);
      for(const a of this.support)if(distance(a.p,this.blast)<32)a.destroyed=true;
      for(const v of this.units)if(v.hp&&distance(v.p,this.blast)<80)v.fear=this.time+1.1;
    }
    let balance=0;
    for(const u of this.units){
      if(!u.hp)continue;
      if(!u.team&&this.time<13){u.p.z=landing(this.time)+u.z-116;continue;}
      if(u.reserve>this.stage||u.chute>this.time)continue;
      if(distance(u.p,this.goal)<14**2)balance+=u.team?-1:1;
      if(u===this.player)continue;
      if(u.riding){
        u.p.copy(u.riding.p);
        if(u.riding.destroyed||distance(u.p,this.goal)<1600||this.time>u.exitAt){u.riding=null;u.p.x+=2;}
        continue;
      }
      const far=distance(u.p,this.player.p)>170**2;
      const range=distance(u.p,this.player.p);
      const period=range>250000?40:range>62500?24:range>10000?16:range>1600?8:4;
      if((this.tick+u.id)%period===0 || (u.target && !u.target.hp)){
        let best=Infinity;
        u.target=null;
        for(let i=u.team?0:this.size;i<(u.team?this.size:this.size*2);i++){
          const v=this.units[i];
          if(!v.hp||v.reserve>this.stage||v.riding)continue;
          const d=distance(u.p,v.p);
          if(d<best){best=d;u.target=v;}
        }
        const squad=this.squads[Math.floor(u.id/10)];
        if(!squad.focus?.hp||u.id%10===0)squad.focus=u.target;
        if(u.id%3===0&&squad.focus?.hp&&distance(u.p,squad.focus.p)<best+240)u.target=squad.focus;
        const push=clamp((this.time-25)/105,0,1);
        if(this.stage>(this.operation?3:0)){
          u.post=false;
          u.goal.set(this.goal.x+(u.id%7-3)*2,0,this.goal.z+(u.id%9-4)*2);
          if(u.id%5===0&&distance(u.p,this.goal)>140**2&&!u.exitAt){
            const ride=this.support.find(a=>a.team===u.team&&!a.post&&!a.destroyed&&distance(a.p,u.p)<36);
            if(ride){u.riding=ride;u.exitAt=this.time+25;continue;}
          }
        }else if(!u.team){
          const wave=clamp(push*1.4-(u.id%5)*.11,0,1);
          u.goal.set(u.x*(1-wave)+(u.id%9-4)*2,0,-21-wave*51-u.id%9);
        }
        else u.goal.set(u.x*(1-push*.75),0,u.z-push*20);
      }
      if(!u.post && (this.tick+u.id)%period===0){
        const mate=this.units.slice(u.id-u.id%10,u.id-u.id%10+10).find(v=>v.hp>0&&v!==u&&!v.riding&&v.reserve<=this.stage&&v.hp<36&&distance(u.p,v.p)<225);
        if(mate){
          u.goal.copy(mate.p);
          if(distance(u.p,mate.p)<5){mate.hp+=34;this.savedIds.add(mate.id);this.say('Yarador safdoshga yordam berildi.');}
        }
        const squad=this.squads[Math.floor(u.id/10)];
        if(squad.live<=4){
          const neighbor=this.units.find(v=>v!==u&&v.hp&&v.team===u.team&&Math.floor(v.id/10)!==Math.floor(u.id/10)&&distance(v.p,u.p)<100);
          if(neighbor)u.goal.x=(u.goal.x+neighbor.p.x)*.5;
        }
        if(squad.live===1&&u.hp<15&&u.team!==this.side&&u.fear>this.time){
          u.surrender=true;this.hit(u,u.hp);if(this.winner!==undefined)return;continue;
        }
        for(const v of this.units){
          if(v===u||!v.hp||v.team!==u.team||distance(v.p,u.p)>2)continue;
          const sign=u.p.x>v.p.x||u.p.x===v.p.x&&u.id>v.id?1:-1;
          if(distance(v.p,u.p)<.65)u.p.x+=sign*.42;
          u.goal.x+=u.p.x===v.p.x?(u.id<v.id?-1:1):Math.sign(u.p.x-v.p.x);
        }
        u.goal.x=clamp(u.goal.x,bounds.west+1,bounds.east-1);
      }
      if(u.fear>this.time||u.rest>this.time){u.bot.velocity.set(0,0,0);continue;}
      if(!u.post&&distance(u.p,u.goal)>1){
        u.stamina-=dt/55;
        if(u.stamina<=0){u.rest=this.time+2;u.stamina=1;}
        u.bot.maxSpeed=(this.stage?5.3:2.9)+u.temper*1.3;
        const oldX=u.p.x,oldZ=u.p.z;
        u.bot.update(dt);
        if(this.blocked&&!far&&this.blocked(u.p.x,u.p.z)){
          u.p.set(oldX,0,oldZ);
          const sign=u.id%2?1:-1;
          for(const dir of [sign,-sign]){
            if(!this.blocked(oldX+dir*dt*5,oldZ)){u.p.x+=dir*dt*5;break;}
            if(!this.blocked(oldX,oldZ+dir*dt*5)){u.p.z+=dir*dt*5;break;}
          }
        }
        u.p.z=clamp(u.p.z,bounds.north+1,bounds.south-1);
      }else u.bot.velocity.set(0,0,0);
      u.cool-=dt;
      if(u.target && u.cool<=0 && distance(u.p,u.target.p)<(u.post?155:76)**2){
        u.cool=u.post?.35:1.3+Math.random()*1.6;
        fx?.(u,u.target);
        if(Math.random()<(u.team===this.side?1:1+this.difficulty*.18)*(u.post?.08:u.team?.205:.18))this.hit(u.target,13);
        if(this.winner!==undefined)return;
      }
    }
    if(this.operation){
      if(this.time>=this.seconds)this.winner=1-this.side;
      else this.progress(dt,balance);
      return;
    }
    this.capture=clamp(this.capture+dt*(balance>0?1:-.5),0,12);
    if(this.capture>=12){
      if(this.stage===2)this.winner=0;
      else{
        this.goal=this.goals[++this.stage];this.capture=0;
        this.say('Yangi sektor · '+this.goal.name);
      }
    }
    else if(this.time>=this.seconds)this.winner=1;
  }
}
