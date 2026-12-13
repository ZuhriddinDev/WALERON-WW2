import clips from './motion.json' with {type:'json'};

export function sample(track,frame){
  const i=Math.min(63,Math.floor(frame));
  return track[i]+(track[i+1]-track[i])*(frame-i);
}

export const drive=clips.drive;
export function playStride(rig,u,running){
  const frame=(u.walkPhase/(2*Math.PI)%1)*64;
  const stride=u.strideLerp;
  const name=u.patient?'carry':u.crouching?'crouch':running?'run':u.fatigue>.65?'tired':'walk';
  for(const [bone,field,axis,curve] of clips[name]){
    rig[bone][field][axis]+=stride*sample(curve,frame);
  }
  for(const [bone,field,axis,curve] of clips.idle){
    rig[bone][field][axis]+=(1-stride)*sample(curve,frame);
  }
}
