import {Beach,clamp,distance} from './beach.js';
export const beaches=['Omaha','Utah','Gold','Juno','Sword'];
const columns=[-1,-2,0,1,2];
export const coastX=(site,origin)=>(columns[site]-columns[origin])*560;
export const saveKey='wal.normandy.operation.1';
const keyStats=['time','tick','stage','seed','offset','weatherPhase','road','incident','walked','saved','supplied','scars','marker','visited','quality','nextBlast','airLosses','drop','pilot','started','capture','rescued','trainArrival','recovery','evacTime'];
const actorProps=['hp','post','reserve','x','z','cool','temper','stamina','fear','rest','rejoin','chute','fell','thrown','destroyed','exitAt','wound'];
const pick=(obj,keys)=>Object.fromEntries(keys.map(k=>[k,obj[k]]));
const pack=u=>({...pick(u,actorProps),position:[u.p.x,u.p.z],velocity:u.bot?[u.bot.velocity.x,u.bot.velocity.z]:null});
const unpack=(u,{position,velocity,...data})=>{
  Object.assign(u,data);u.p.set(position[0],0,position[1]);
  if(velocity)u.bot.velocity.set(velocity[0],0,velocity[1]);
};
export class Operation extends Beach{
  constructor(...args){
    super(...args);
    this.operation=true;
    this.visited=[];this.airLosses=[];this.rescued=0;this.started=0;
    this.goals=[
      {x:0,z:116,name:'Dengizdagi tong'},
      {x:0,z:48,name:beaches[this.map]+' sohili'},
      {x:12,z:this.side?-43:26,name:'Yaradorlar'},
      {x:0,z:-74,name:'Tepalikdagi bunker'},
      {x:-260,z:-618,name:'Saint-Aubin · aholi'},
      {x:160,z:-1430,name:'Vokzal · evakuatsiya'},
      {x:430,z:-2620,name:'Shahar markazi'}
    ];
    this.goal=this.goals[0];
    for(const u of this.units)if(u.reserve){
      u.reserve=u.reserve===1?4:6;
      const place=this.goals[u.reserve];
      u.p.set(place.x+u.x*.5,0,place.z+u.id%8);
    }
  }
  snapshot(){
    return JSON.stringify({settings:[this.side,this.seconds,this.size,this.map,this.difficulty,this.weather],
      state:pick(this,keyStats),units:this.units.map(pack),support:this.support.map(pack),
      rescuedIds:[...this.savedIds],ruins:[...this.ruins],player:this.player.id});
  }
  static restore(raw){
    const s=JSON.parse(raw);
    if(!s.settings||s.state?.stage<0||s.state?.stage>6)throw Error('Checkpoint');
    s.settings[1]??=Infinity;
    const g=new Operation(...s.settings);
    if(s.units.length!==g.units.length||!g.goals[s.state.stage])throw Error('Roster');
    Object.assign(g,s.state);g.incident??=Infinity;
    g.savedIds=new Set(s.rescuedIds);g.ruins=new Set(s.ruins);
    g.grace=g.time+5;g.goal=g.goals[g.stage];g.player=g.units[s.player];g.left=[0,0];
    for(const squad of g.squads)squad.live=0;
    g.units.forEach((u,i)=>{
      unpack(u,s.units[i]);
      if(u.hp){g.left[u.team]++;g.squads[Math.floor(i/10)].live++;}
    });
    g.support.forEach((a,i)=>unpack(a,s.support[i]));
    return g;
  }
  next(){
    if(this.stage===6){this.winner=this.side;return;}
    if(this.stage===4)this.evacTime=this.time;
    this.goal=this.goals[++this.stage];
    this.capture=0;this.started=this.time;this.rescued=0;
    if(this.stage===5)this.trainArrival=this.time+24;
    this.until=0;this.say('Saqlash nuqtasi · '+this.goal.name);
    this.checkpoint?.();
  }
  hit(unit,damage){
    if(unit===this.player){
      if(this.time<(this.grace||0)||this.time-(unit.wound??-1)<.36)return;
      damage*=.72;
    }
    super.hit(unit,damage);
  }
  step(dt,fx){
    if(this.winner!==undefined)return;
    if(this.player.hp>0&&this.stage>=3&&this.player.p.z<54&&this.time-(this.player.wound??-10)>6){
      this.recovery={x:this.player.p.x,z:this.player.p.z};
    }
    for(const u of this.units)if(!u.hp&&u.rejoin<=this.time){
      const pos=u===this.player&&this.recovery?this.recovery:this.goals[Math.max(1,this.stage-1)];
      u.p.set(pos.x+u.id%9-4,0,pos.z+(u.team?-8:8));
      if(u===this.player&&this.recovery)u.p.set(pos.x,0,pos.z);
      if(u.team!==this.side)u.p.set(this.goal.x+u.id%15-7,0,this.goal.z-20);
      if(u===this.player)this.grace=this.time+5;
      u.hp=100;u.riding=null;u.surrender=false;u.target=null;u.bot.velocity.set(0,0,0);
      this.left[u.team]++;this.squads[Math.floor(u.id/10)].live++;
    }
    super.step(dt,fx);
  }
  get trainZ(){
    const age=(this.time-this.trainArrival+120)%120;
    return this.goals[5].z+(age<35?0:age<77.5?(age-35)*13:(age-120)*13);
  }
  get taskPoint(){
    if(this.stage===2||this.stage===4)return {x:this.goal.x+this.rescued*3-2,z:this.goal.z+2};
    return this.goal;
  }
  get objective(){
    return ['Kirish · Space','Sohilga chiqing','F · Ikki yaradorga yordam bering',
      this.side?'Bunkerni himoya qiling':'Bunkerni egallang','F · Fuqarolarni kuzating',
      Math.abs(this.trainZ-this.goal.z)<12?'F · Poyezdni jo‘nating':'Poyezdni kuting',
      'Maydonni saqlang'][this.stage];
  }
  progress(dt,balance){
    if(!this.player.hp)return;
    const d=distance(this.player.p,this.goal),inside=d<18**2;
    if(this.stage===0){if(this.time>=.05)this.next();return;}
    if(this.stage===1){
      if(this.time>=13&&(this.side||this.player.p.z<=55))this.next();
      return;
    }
    if(this.stage===2||this.stage===4||this.stage===5){
      const count=this.stage===2?2:this.stage===4?3:1;
      const ready=this.stage!==5||Math.abs(this.trainZ-this.goal.z)<12;
      if(this.interact&&distance(this.player.p,this.taskPoint)<(this.stage===5?100:7)&&ready){
        this.capture+=dt*6;
        if(this.capture>=12){
          this.rescued++;this.capture=0;
          if(this.stage===2)this.savedIds.add('mission'+this.rescued);
          if(this.rescued>=count)this.next();
        }
      }else this.capture=0;
      return;
    }
    const allies=this.side?-balance:balance;
    this.capture=clamp(this.capture+dt*(inside?(allies>=0?1:.23):-.2),0,12);
    if(this.capture>=12)this.next();
  }
}
