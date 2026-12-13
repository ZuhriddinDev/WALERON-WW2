import {Vehicle,SeekBehavior,Vector3} from 'yuka';

export const height=z=>Math.max(-1,Math.min(18,(64-z)*.047+Math.max(0,Math.min(83,20-z))*.146));
export const landing=t=>Math.max(64,116-t*4);
export const distance=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
export const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));

export class Beach {
  constructor(side,seconds=600){
    this.side=side;
    this.time=0;
    this.seconds=seconds;
    this.capture=0;
    this.nextBlast=17;
    this.blast=null;
    this.left=[100,100];
    this.tick=0;
    this.squads=Array.from({length:20},()=>({live:10,focus:null}));
    this.support=Array.from({length:8},(_,i)=>({
      team:i%2,post:i>=6,p:new Vector3((Math.floor(i/2)-1.5)*30,0,i%2?-65:58),
      cool:18+i*2
    }));
    this.units=Array.from({length:200},(_,id)=>{
      const team=id>=100?1:0,slot=id%100,lane=Math.floor(slot/10);
      const x=(lane-4.5)*12+(slot%2-.5)*1.6;
      const z=team?-76+slot%10*5:116+Math.floor(slot%10/2)*1.3;
      const bot=new Vehicle();
      bot.position.set(x,0,z);
      bot.maxSpeed=2.9+slot%7*.21;
      bot.maxForce=10;
      const goal=new Vector3();
      bot.steering.add(new SeekBehavior(goal));
      return {id,team,bot,p:bot.position,goal,x,z,hp:100,cool:slot%13*.13,post:team&&slot%10===0};
    });
    this.player=this.units[side*100+44];
  }
  hit(u,damage){
    if(this.winner!==undefined||u.hp<=0)return;
    u.wound=this.time;
    u.hp=Math.max(0,u.hp-damage);
    if(u.hp)return;
    u.fell=this.time;
    u.thrown=damage>=22&&damage!==52;
    this.squads[Math.floor(u.id/10)].live--;
    if(!--this.left[u.team])this.winner=1-u.team;
    else if(u===this.player)this.player=this.units.find(v=>v.team===u.team&&v.hp>0);
  }
  step(dt,fx){
    if(this.winner!==undefined)return;
    this.time+=dt;
    this.tick++;
    if(this.time>=this.nextBlast){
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
      if(!a.post&&this.time>14)a.p.z=a.team?-65+Math.min(30,(this.time-14)*.6):58-Math.min(104,(this.time-14)*1.15);
      if(this.time<a.cool)continue;
      a.cool=this.time+10+Math.random()*9;
      const candidates=this.units.filter(u=>u.hp&&u.team!==a.team);
      const target=candidates[Math.floor(Math.random()*candidates.length)];
      if(!target)continue;
      fx?.(a,target);
      this.blast={x:target.p.x,z:target.p.z,start:this.time};
      for(const v of candidates)if(distance(v.p,target.p)<8)this.hit(v,26);
      if(this.winner!==undefined)return;
    }
    let balance=0;
    for(const u of this.units){
      if(!u.hp)continue;
      if(!u.team&&this.time<13){u.p.z=landing(this.time)+u.z-116;continue;}
      if(Math.hypot(u.p.x,u.p.z+74)<14)balance+=u.team?-1:1;
      if(u===this.player)continue;
      if((this.tick+u.id)%6===0 || !u.target || !u.target.hp){
        let best=Infinity;
        u.target=null;
        for(let i=u.team?0:100;i<(u.team?100:200);i++){
          const v=this.units[i];
          if(!v.hp)continue;
          const d=distance(u.p,v.p);
          if(d<best){best=d;u.target=v;}
        }
        const squad=this.squads[Math.floor(u.id/10)];
        if(!squad.focus?.hp||u.id%10===0)squad.focus=u.target;
        if(u.id%3===0&&squad.focus?.hp&&distance(u.p,squad.focus.p)<best+240)u.target=squad.focus;
        const push=clamp((this.time-25)/105,0,1);
        if(!u.team){
          const wave=clamp(push*1.4-(u.id%5)*.11,0,1);
          u.goal.set(u.x*(1-wave)+(u.id%9-4)*2,0,-21-wave*51-u.id%9);
        }
        else u.goal.set(u.x*(1-push*.75),0,u.z-push*20);
      }
      if(!u.post && this.tick%6===u.id%6){
        const squad=this.squads[Math.floor(u.id/10)];
        if(squad.live<=4){
          const neighbor=this.units.find(v=>v!==u&&v.hp&&v.team===u.team&&Math.floor(v.id/10)!==Math.floor(u.id/10)&&distance(v.p,u.p)<100);
          if(neighbor)u.goal.x=(u.goal.x+neighbor.p.x)*.5;
        }
        for(const v of this.units){
          if(v===u||!v.hp||v.team!==u.team||distance(v.p,u.p)>2)continue;
          u.goal.x+=u.p.x===v.p.x?(u.id<v.id?-1:1):Math.sign(u.p.x-v.p.x);
        }
        u.goal.x=clamp(u.goal.x,-64,64);
      }
      if(!u.post&&distance(u.p,u.goal)>1){
        u.bot.update(dt);
        u.p.z=Math.max(-76,u.p.z);
      }else u.bot.velocity.set(0,0,0);
      u.cool-=dt;
      if(u.target && u.cool<=0 && distance(u.p,u.target.p)<(u.post?155:76)**2){
        u.cool=u.post?.35:1.3+Math.random()*1.6;
        fx?.(u,u.target);
        if(Math.random()<(u.post?.08:u.team?.17:.206))this.hit(u.target,13);
        if(this.winner!==undefined)return;
      }
    }
    this.capture=clamp(this.capture+dt*(balance>0?1:-.5),0,12);
    if(this.capture>=12)this.winner=0;
    else if(this.time>=this.seconds)this.winner=1;
  }
}
