import {beaches,coastX} from './operation.js';
import {distance} from './beach.js';

export function maps(){
  const paper=document.querySelector('#paperMap'),mini=document.querySelector('#mini');
  let active,last=-1,zoom=1,tx=400,ty=640;
  paper.onwheel=e=>{
    e.preventDefault();
    const r=paper.getBoundingClientRect(),a=800*(e.clientX-r.left)/r.width,b=800*(e.clientY-r.top)/r.height;
    const next=Math.max(1,Math.min(8,zoom*(e.deltaY<0?2:.5)));
    tx=next===1?400:a-(a-tx)*next/zoom;ty=next===1?640:b-(b-ty)*next/zoom;
    zoom=next;paint(active,true);
  };
  function paint(g,big){
    const el=big?paper:mini,c=el.getContext('2d'),p=g.player.p;
    const scale=big?.16*zoom:.58,ox=big?tx:87-p.x*scale,oz=big?ty:87-p.z*scale;
    const x=a=>ox+a*scale,y=b=>oz+b*scale;
    const dot=(a,b,r,color)=>{
      c.fillStyle=color;c.beginPath();c.arc(x(a),y(b),r,0,7);c.fill();
    };
    const label=(text,a,b)=>{
      c.fillStyle='#382d22';c.font='bold 16px Georgia';c.textAlign='center';c.fillText(text,x(a),y(b));
    };
    c.fillStyle=big?'#dfceaa':'#24332e';c.fillRect(0,0,800,800);
    c.fillStyle=big?'#91b0ad':'#295464';c.fillRect(0,y(72),800,800);
    if(big){
      for(const [a,b] of g.visited)dot(a,b,23*zoom,'#73835436');
      c.strokeStyle='#90775344';c.lineWidth=1;
      for(let i=0;i<=800;i+=40){c.strokeRect(i,0,40,800);c.strokeRect(0,i,800,40);}
      c.strokeStyle='#5d9297';c.lineWidth=4;
      c.beginPath();c.moveTo(x(-182),y(-995));c.lineTo(x(-18),y(-995));c.stroke();
      c.fillStyle='#5c71472e';
      for(let j=0;j<210;j++){
        const a=Math.sin(j*83)*2230,b=-3800+j%20*157;
        c.beginPath();c.arc(x(a),y(b),zoom*(3+j%9),0,Math.PI*2);c.fill();
      }
      c.strokeStyle='#755e45';c.lineWidth=3;
      beaches.forEach((name,i)=>{
        const a=coastX(i,g.map);
        c.beginPath();c.moveTo(x(a),y(0));
        for(const v of g.goals.slice(4))c.lineTo(x(v.x),y(v.z));
        c.stroke();label(name,a,270);
      });
      label('Ferma',-760,-630);label('Ko‘prik',-100,-995);label('Zavod',760,-1350);
      for(const v of g.goals.slice(4))label(v.name,v.x,v.z-120);
      label('LA MANCHE',0,705);
      c.fillStyle='#524230';c.font='bold 17px Georgia';c.fillText('N',752,32);
      c.beginPath();c.moveTo(752,38);c.lineTo(742,72);c.lineTo(752,65);c.lineTo(762,72);c.fill();
      c.fillRect(24,763,80,3);c.fillText(500/zoom+' m',64,750);
    }
    for(const a of g.support)if(!a.destroyed)dot(a.p.x,a.p.z,4,'#644488');
    for(const u of g.units)if(u.hp&&u.team===g.side)dot(u.p.x,u.p.z,2,'#469580');
    dot(g.goal.x,g.goal.z,6,'#b64d1c');
    if(g.marker){
      c.strokeStyle='#c6427b';c.lineWidth=2;c.setLineDash([5,6]);c.beginPath();
      c.moveTo(x(p.x),y(p.z));c.lineTo(x(g.marker.x),y(g.marker.z));c.stroke();c.setLineDash([]);
      dot(g.marker.x,g.marker.z,6,'#cc2975');
    }
    dot(p.x,p.z,5,big?'#111':'white');
    if(big)document.querySelector('#mapInfo').textContent=g.goal.name+' · '+Math.round(Math.sqrt(distance(g.goal,p)))+' m  |  '+(g.marker?'Belgi · '+Math.round(Math.sqrt(distance(g.marker,p)))+' m':'Belgi uchun bosing · G‘ildirak bilan kattalashtiring');
  }
  paper.onclick=e=>{
    const rect=paper.getBoundingClientRect();
    active.marker={x:(800*(e.clientX-rect.left)/rect.width-tx)/(.16*zoom),z:(800*(e.clientY-rect.top)/rect.height-ty)/(.16*zoom)};
    paint(active,true);
  };
  document.querySelector('#clear').onclick=()=>{active.marker=null;paint(active,true);};
  return (g,big=false)=>{
    if(big){if(active!==g){zoom=1;tx=400;ty=640;}active=g;paint(g,true);return;}
    if(last===g.tick||g.tick%3)return;
    last=g.tick;
    const p=g.player.p;
    if(!g.visited.length||Math.hypot(g.visited.at(-1)[0]-p.x,g.visited.at(-1)[1]-p.z)>120)g.visited.push([p.x,p.z]);
    paint(g,false);
  };
}
