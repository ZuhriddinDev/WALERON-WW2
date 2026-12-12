import * as THREE from 'three';
import {threats} from './combatDetails.js';

export const intelNotes = [
  'Harbiy poligonlarda masofa belgilari askarlarga nishongacha bo‘lgan masofani ko‘z bilan baholashni o‘rgatgan.',
  'Okop tubiga yotqizilgan taxtalar askarlarning oyoqlarini loy va suvdan balandroqda saqlagan.',
  'Qorli shaharlarda oq niqob kiyimlari harakatdagi askarning siluetini kamroq sezilarli qilgan.',
  'Urushda ko‘chma ko‘prik qismlari yuk mashinalarida tashilgan.',
  'Tank ekipajlari shovqinli mashina ichida ichki aloqa tizimidan foydalangan.',
  'Tunda yoritgich raketalarning parashyuti ularning osmonda uzoqroq turishini ta’minlagan.',
  'Temiryo‘l uzellari frontga oziq-ovqat, yoqilg‘i va texnika yetkazishda muhim bo‘lgan.',
  'Artilleriya kuzatuvchilari dala telefonlari orqali batareyalar bilan bog‘langan.',
  'Dala aerodromlarida samolyotlar orasiga tuproq ko‘tarmalari qurilgan.',
  'Dengiz orqali tashilgan yuklar portlarda temiryo‘l va avtomobil transportiga o‘tkazilgan.',
  'Qishki yurishlarda sovuq akkumulyator quvvati va dvigatellarni ishga tushirishga ta’sir qilgan.',
  'Istehkomlarning kuzatuv teshiklari tashqarini pana joydan ko‘rish imkonini bergan.',
  'Qo‘mondonlik punktlarida qog‘oz xaritalar va aloqa jurnallari vaziyatni kuzatish uchun ishlatilgan.',
];

export class FieldEffects {
  constructor(game) {
    this.game = game;
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
    document.getElementById('hud-root').append(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.group = new THREE.Group();
    game.scene.add(this.group);
    this.helmetGeo = new THREE.SphereGeometry(0.165, 12, 6, 0, Math.PI * 2, 0, 1.8);
    this.helmetGeo.scale(1.04,0.78,1.2);
    this.steel = new THREE.MeshStandardMaterial({color:0x515748,metalness:0.55,roughness:0.52,side:THREE.DoubleSide});
    this.puffGeo = new THREE.IcosahedronGeometry(1, 0);
    this.flare = new THREE.PointLight(0xff6855, 0, 100, 1.2);
    this.canopy = new THREE.Mesh(this.helmetGeo, new THREE.MeshBasicMaterial({color:0xcac3ae,side:THREE.DoubleSide}));
    this.canopy.scale.set(9,5,9);
    this.canopy.position.y = 2;
    this.burner = new THREE.Mesh(this.puffGeo, new THREE.MeshBasicMaterial({color:0xffede2}));
    this.burner.scale.setScalar(0.24);
    const lines = [];
    for (let i = 0; i < 6; i++) {
      const angle = i * Math.PI / 3;
      lines.push(0,0,0,1.42*Math.cos(angle),2,1.65*Math.sin(angle));
    }
    const cords = new THREE.BufferGeometry();
    cords.setAttribute('position',new THREE.Float32BufferAttribute(lines,3));
    this.lines = new THREE.LineSegments(cords,new THREE.LineBasicMaterial({color:0x958f83}));
    this.flare.add(this.canopy, this.lines, this.burner);
    this.group.add(this.flare);
    this.breathMesh=new THREE.Mesh(this.puffGeo,new THREE.MeshBasicMaterial({color:0xb9c4c7}));
    this.breathVelocity=new THREE.Vector3();
    this.reset();
  }

  reset() {
    for (const fx of this.items || []) this.remove(fx);
    this.items = [];
    this.shots = [];
    this.hit = null;
    this.flare.visible = false;
    this.clock = 0;
    this.splashUntil=0;this.threatPlayed=false;
    this.nextFlare = 2;
    this.nextBreath = 0.8;
  }

  remove(fx) {
    this.group.remove(fx.mesh);

  }

  helmet(hit) {
    if (hit.enemy.lostHelmet || hit.isFuelTankHit) return;
    hit.enemy.lostHelmet = true;
    hit.enemy.group.traverse(node => {
      if (node.isMesh && /helmet|stahlhelm|kaska/i.test(node.name)) node.visible = false;
    });
    const mesh = new THREE.Mesh(this.helmetGeo, this.steel);
    if (hit.enemy.fieldHelmet) hit.enemy.fieldHelmet.getWorldPosition(mesh.position);
    else mesh.position.copy(hit.point);
    this.group.add(mesh);
    this.items.push({mesh, velocity:new THREE.Vector3(Math.random()*2-1, 3.7, 0.9), life:3});
    this.game.audio._tone('triangle', 1520, 920, 0.23, 0.18);
    this.game.audio._tone('sine', 2630, 2220, 0.14, 0.08);
  }

  shot(pos) {
    this.shots.push({pos:pos.clone(), time:this.clock});
    if (this.shots.length > 12) this.shots.shift();
  }

  update(dt) {
    const g = this.game;
    this.clock += dt;
    for (const enemy of g.soldiers.enemies) {
      if (enemy.dead || enemy.fieldHelmet || enemy.lostHelmet || enemy.rig) continue;
      const shell = new THREE.Mesh(this.helmetGeo, this.steel);
      shell.name = 'field_helmet';
      shell.position.set(0,1.72,0);
      enemy.body.add(shell);
      enemy.fieldHelmet = shell;
    }
    const pos = g.player.pos;
    if(!this.threatPlayed && this.clock>22){
      this.threatPlayed=true;
      const msg=g.i18n.pick(threats[g.currentChapter.id] || {
        UZ:'Sizni kuzatyapman, askar. Hali yana uchrashamiz.',
        EN:'I am watching you, soldier. We will meet again.',
        RU:'\u041c\u044b \u0435\u0449\u0451 \u0432\u0441\u0442\u0440\u0435\u0442\u0438\u043c\u0441\u044f.'
      });
      g.audio.playRadioBeep();g.hud.showRadio('GEN. SHTAYNER',msg,8);
      if(window.speechSynthesis && g.audio.volume>0){
        const voice=new SpeechSynthesisUtterance(msg);
        voice.lang={UZ:'uz-UZ',EN:'en-US',RU:'ru-RU'}[g.i18n.lang];
        voice.volume=Math.min(1,g.audio.volume*g.audio.sfxVolume);voice.pitch=0.8;
        window.speechSynthesis.speak(voice);
      }
    }
    const cold = [6,11].includes(g.currentChapter.id);
    if (cold && this.clock >= this.nextFlare) {
      this.nextFlare = this.clock + 18;
      this.flareStart = this.clock;
      this.launchY = g.mapBuilder.getTerrainHeight(pos.x + Math.sin(this.clock)*23,pos.z-40) + 1;
      this.flare.position.set(pos.x + Math.sin(this.clock)*23, this.launchY, pos.z-40);
      this.flare.color.setHex(g.currentChapter.id === 6 ? 0xff5142 : 0xfff4da);
      this.burner.material.color.copy(this.flare.color);
      this.flare.visible = true;
    }
    if (this.flare.visible) {
      const age = this.clock - this.flareStart;
      this.canopy.visible = this.lines.visible = age > 1.4;
      this.flare.position.y = this.launchY + (age < 1.4 ? 32 * Math.sin(age/1.4 * Math.PI/2) : 32-(age-1.4)*1.25);
      this.flare.position.x += dt*0.32;
      this.flare.intensity = (70 + 4*Math.sin(this.clock*14))*THREE.MathUtils.clamp(17-age,0,1);
      this.flare.visible = age < 17;
    }
    if (cold && this.clock >= this.nextBreath && g.controlMode === 'FOOT' && !g.player.dead) {
      this.nextBreath = this.clock + 2.8;
      const mesh=this.breathMesh;
      g.camera.localToWorld(mesh.position.set(0.06,-0.16,-0.4));
      const velocity = g.camera.getWorldDirection(this.breathVelocity).multiplyScalar(0.52);
      velocity.y += 0.12;
      this.group.add(mesh);
      this.items.push({mesh,velocity,life:1,breath:true});
    }
    for (let i=this.items.length-1; i>=0; i--) {
      const fx=this.items[i];
      fx.life -= dt;
      if (fx.life <= 0) { this.remove(fx); this.items.splice(i,1); continue; }
      fx.mesh.position.addScaledVector(fx.velocity,dt);
      if (fx.breath) {
        fx.mesh.scale.setScalar((0.012+(1-fx.life)*0.05)*Math.min(1,fx.life*3));

      } else {
        fx.velocity.y -= 9*dt;
        const floor=g.mapBuilder.getTerrainHeight(fx.mesh.position.x,fx.mesh.position.z)+0.1;
        if (fx.mesh.position.y < floor) { fx.mesh.position.y=floor; fx.velocity.set(0,0,0); }
        else fx.mesh.rotation.z += dt*7;
      }
    }
    this.draw();
  }

  draw() {
    const g=this.game, c=this.ctx, w=this.canvas.clientWidth, h=this.canvas.clientHeight;
    if (!w || !h) return;
    if (this.canvas.width!==w || this.canvas.height!==h) {this.canvas.width=w;this.canvas.height=h;}
    c.clearRect(0,0,w,h);
    if(g.currentChapter.id===2){
      for(let i=0;i<15;i++){
        const edge=i%2===0?0.05:0.91;
        const x=w*(edge+Math.sin(i*17)*0.042);
        const y=h*((i*0.271+this.clock*(0.07+i%3*0.02))%1);
        c.fillStyle='rgba(188,207,216,0.28)'; c.beginPath();c.ellipse(x,y,2,5,0.2,0,Math.PI*2);c.fill();
        if(this.clock<this.splashUntil){
          c.fillStyle='rgba(84,63,42,'+(this.splashUntil-this.clock)*0.23+')';
          c.beginPath();c.ellipse(x,h*((i*0.271)%1),12+i%4*3,8+i%3*4,i,0,Math.PI*2);c.fill();
        }
      }
    }
    const weapon=g.weapons.getActiveWeapon();
    const heat=g.activeEmplacement||weapon;
    if(heat?.cooldownHeat>0 || g.weapons.steady){
      c.fillStyle='#ead9ac'; c.font='bold 13px monospace'; c.textAlign='center';
      c.fillText(heat?.cooldownHeat>0?'COOLING '+heat.cooldownHeat.toFixed(1)+'s':'SHIFT '+g.weapons.breath.toFixed(1)+'s',w/2,h*0.63);
    }
    const heading=-g.player.yaw*180/Math.PI;
    const delta=a=>THREE.MathUtils.euclideanModulo(a-heading+180,360)-180;
    const bearing=p=>Math.atan2(p.x-g.player.pos.x,g.player.pos.z-p.z)*180/Math.PI;
    const span=Math.min(w*0.48,370), y=12, pixel=span/140;
    c.save(); c.translate(w/2,y); c.textAlign='center'; c.font='bold 11px monospace';
    c.fillStyle='rgba(16,22,19,.66)'; c.fillRect(-span/2,0,span,24);
    c.beginPath();c.rect(-span/2,0,span,24);c.clip();
    for(let a=0;a<360;a+=5){
      const x=delta(a)*pixel;
      c.fillStyle='#e4dfcd'; c.fillRect(x,0,1,a%15===0?6:3);
      if(a%45===0)c.fillText(['N','NE','E','SE','S','SW','W','NW'][a/45],x,19);
    }
    c.fillStyle='#f8cc76';c.fillText('◆',THREE.MathUtils.clamp(delta(bearing(g.mission.waypoint))*pixel,-span/2+5,span/2-5),10);
    this.shots=this.shots.filter(s=>this.clock-s.time<1.3);
    for(const s of this.shots){c.fillStyle='#ff594e';c.beginPath();c.arc(THREE.MathUtils.clamp(delta(bearing(s.pos))*pixel,-span/2+3,span/2-3),8,3,0,Math.PI*2);c.fill();}
    c.restore();
    c.fillStyle='#f5e8c9';
    c.beginPath();c.moveTo(w/2-3,y+26);c.lineTo(w/2,y+22);c.lineTo(w/2+3,y+26);c.fill();
    if(this.hit && this.clock-this.hit.time<0.95){
      const angle=delta(bearing(this.hit.pos))*Math.PI/180-Math.PI/2;
      c.strokeStyle='rgba(247,53,40,'+(1-(this.clock-this.hit.time)/0.95)+')';c.lineWidth=5;
      c.beginPath();c.arc(w/2,h/2,Math.min(w,h)*0.11,angle-0.42,angle+0.42);c.stroke();
    }
  }
}
