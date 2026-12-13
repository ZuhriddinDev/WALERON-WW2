export function demo(i18n,name,go){
 const key='wal_demo_'+name;
 if(localStorage.getItem(key)==='1')return go();
 const pick=(UZ,EN,RU)=>i18n.pick({UZ,EN,RU});
 const d=document.createElement('dialog');d.className='network';
 d.innerHTML=`<header><h2>${name}</h2><small>◆ DEMO</small></header>
 <p>${pick('Bu rejim demo versiyada ishlamoqda. Ishlab chiqish davom etmoqda. Qotishlar va ulanishda uzilishlar bo‘lishi mumkin.','This mode is a demo in development. Freezes and connection issues may occur.','Это демоверсия в разработке. Возможны зависания и сбои подключения.')}</p>
 <label style="display:flex;align-items:center;gap:10px;margin:14px 0"><input type="checkbox">${pick('Boshqa ko‘rsatilmasin','Do not show again','Больше не показывать')}</label>
 <div class="line"><button>${pick('Orqaga','Back','Назад')}</button><button class="gold">${pick('Davom etish','Continue','Продолжить')}</button></div>`;
 document.body.append(d);d.showModal();
 d.oncancel=()=>d.remove();
 const [back,next]=d.querySelectorAll('button');
 back.onclick=()=>d.remove();
 next.onclick=()=>{if(d.querySelector('input').checked)localStorage.setItem(key,'1');d.remove();go();};
}
