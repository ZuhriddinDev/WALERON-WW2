// Record game audio only. Voice chat and microphone tracks stay private.
export function film(canvas,parent=document.body,audio=null){
  let recorder;
  const badge=document.createElement('div');
  badge.style.cssText='position:fixed;top:14%;right:3%;background:#271c17dd;color:#f7e1aa;padding:10px 14px;z-index:9900;font:bold 13px monospace;pointer-events:none';
  function stop(){
    if(recorder?.state==='recording')recorder.stop();
    badge.remove();
  }
  function toggle(){
    if(recorder?.state==='recording'){stop();return;}
    parent.append(badge);
    if(!canvas.captureStream||!window.MediaRecorder){badge.textContent='WebM mavjud emas';return;}
    const stream=canvas.captureStream(30),chunks=[];
    const sink=audio?.ctx&&audio.master?audio.ctx.createMediaStreamDestination():null;
    if(sink){
      audio.master.connect(sink);
      stream.addTrack(sink.stream.getAudioTracks()[0]);
    }
    function cleanup(){
      if(sink)audio.master.disconnect(sink);
      stream.getTracks().forEach(t=>t.stop());
    }
    try{
      recorder=new MediaRecorder(stream,MediaRecorder.isTypeSupported('video/webm')?{mimeType:'video/webm'}:{});
    }catch{
      cleanup();badge.textContent='Video yozishni boshlash imkoni bo‘lmadi';return;
    }
    const rec=recorder;
    rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
    rec.onstop=()=>{
      cleanup();
      if(!chunks.length)return;
      const url=URL.createObjectURL(new Blob(chunks,{type:rec.mimeType}));
      const a=document.createElement('a');a.href=url;a.download='Waleron-'+Date.now()+(rec.mimeType.includes('mp4')?'.mp4':'.webm');a.click();setTimeout(()=>URL.revokeObjectURL(url),8000);
    };
    rec.start(1000);badge.textContent='● FILM STUDIO   /   F8 • Saqlash';
  }
  return {toggle,stop};
}
