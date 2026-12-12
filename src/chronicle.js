const names=['Anvar','Yusuf','Vali','Rustam','Karim','Said','Olim','Farhod','Botir','Salim','Akmal','Nodir'];
const clamp=n=>Math.max(0,Math.min(100,n));
export function archive(){
  return JSON.parse(localStorage.getItem('wal_archive')||'{"crew":{},"issues":{},"letters":[],"towns":{}}');
}
export function save(a){localStorage.setItem('wal_archive',JSON.stringify(a));}
export function bond(a,id){
  return a.crew[id]??={name:names[id]||'Safdosh '+id,temper:['steady','cautious','helper'][id%3],trust:45,friend:10,mood:65,tired:0,events:[]};
}
export function remember(b,key,chapter,score){
  if(b.events.some(e=>e.key===key&&e.chapter===chapter))return;
  b.events.push({key,chapter});
  b.trust=clamp(b.trust+score);
  b.mood=clamp(b.mood+score);
  b.friend=clamp(b.friend+Math.ceil(score*.7));
}
export function rescue(g,u){
  const a=archive(),id=u.serviceId??g.soldiers.allies.indexOf(u);
  if(id<0)return;
  const b=bond(a,id);
  remember(b,'Yordam',g.currentChapter.id,24);save(a);
  u.temper='helper';
}
export function reunion(d){
  const g=d.g,units=g.soldiers.allies;
  if(!units.length)return;
  const a=archive();
  const returning=Object.entries(a.crew).filter(([,b])=>b.events.some(e=>e.key==='Yordam'&&e.chapter<g.currentChapter.id)).map(([id])=>Number(id));
  const ids=[...new Set([...returning,...units.map((_,i)=>i)])];
  units.forEach((u,i)=>{
    u.serviceId=ids[i];
    const b=bond(a,u.serviceId);
    u.serviceName=b.name;
    u.temper=b.trust>=65?'helper':b.mood<40?'cautious':b.temper;
    u.fatigue=b.tired/150;
    const past=b.events.find(e=>e.key==='Yordam'&&e.chapter<g.currentChapter.id);
    if(past&&!d.greeting)d.greeting=[b.name,past.chapter+'-bobda menga yordam berganingiz esimda. Bugun yoningizdaman!'];
  });
  d.reunited=true;
  d.nextServiceId=Math.max(...ids)+1;
}
export function report(g){
  const a=archive(),id=g.currentChapter.id;
  const alive=g.soldiers.allies.filter(x=>!x.dead).length;
  let helped=0;
  g.soldiers.allies.forEach((u,i)=>{
    const b=bond(a,u.serviceId??i);
    b.tired=clamp(Math.round((u.fatigue||0)*100));
    if(b.events.some(e=>e.chapter===id&&e.key==='Yordam'))helped++;
    if(!u.dead)remember(b,'Safda',id,3);
    if(id===3)remember(b,'Viktor',id,localStorage.wal_commander?9:-8);
  });
  const lead=helped?helped+' yarador safga qaytdi':id===3&&localStorage.wal_commander?'Viktor qutqarildi':id===4?(localStorage.wal_bridge?'Ko‘prik saqlab qolindi':'Ko‘prik quladi'):g.i18n.pick(g.currentChapter.title);
  a.issues[id]={lead,alive,helped};
  save(a);
  try{if(g.director?.picture)localStorage.setItem('wal_issue_'+id,g.director.picture);}catch{}
}
export function paper(root,id){
  const a=archive(),issue=a.issues[id];
  if(!issue)return;
  const el=document.createElement('dialog');
  el.style.cssText='width:min(580px,82vw);background:#e4d4b2;color:#31261a;border:6px double #55442d;padding:26px;text-align:center;font:19px Georgia';
  el.innerHTML='<b>WALERON　 /　 № '+id+'</b><h1 style="border-block:4px double;padding:10px">FRONT XABARLARI</h1><h2></h2><p></p><button>Yopish</button>';
  el.querySelector('h2').textContent=issue.lead;
  el.querySelector('p').textContent='Bob oxirida safda qolganlar — '+issue.alive+'. Qutqarilgan safdoshlar — '+issue.helped+'.';
  const src=localStorage.getItem('wal_issue_'+id);
  if(src){const image=new Image();image.src=src;image.style.cssText='width:80%;filter:sepia(.7) contrast(1.15)';el.querySelector('p').before(image);}
  el.querySelector('button').onclick=()=>el.close();el.onclose=()=>el.remove();root.append(el);el.showModal();
}
