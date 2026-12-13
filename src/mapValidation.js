const gridN=81;
export function validateMap(data,catalog){
  if(!data||data.version!==2||!Array.isArray(data.items)||data.items.length>300||
    !['Tong','Kun','Oqshom','Tun'].includes(data.time)||!['Ochiq','Yomg‘ir','Qor'].includes(data.weather)||
    !['Yetib borish','Qutqarish','Sayohat'].includes(data.goal))throw Error('Format');
  if(!Number.isInteger(data.size??80)||(data.size??80)<64||(data.size??80)>4000)throw Error('Size');
  if(!data.items.every(a=>Array.isArray(a)&&a.length===4&&catalog.includes(a[0])&&a.slice(1).every(v=>Number.isFinite(v)&&Math.abs(v)<=(data.size??80)/2)))throw Error('Model');
  for(const [k,max] of [['heights',10],['paint',3]]){
    if(!Array.isArray(data[k])||data[k].length!==gridN**2||!data[k].every(v=>Number.isInteger(v)&&Math.abs(v)<=max))throw Error(k);
  }
  return data;
}
