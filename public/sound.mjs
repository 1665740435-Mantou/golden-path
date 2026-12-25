// Tiny pre-rendered sounds keep audio-device startup off the input handler.
// Browser audio policy may mute a cue. A muted or rejected cue never blocks work.
export const SoundFX=(()=>{
  let enabled=true;
  try{enabled=localStorage.getItem('gp.sound')!=='off';}catch{}
  const voices=new Map();
  const names=['tick','stick','tear','chime'];
  function prepare(){
    if(!enabled||!window.Audio)return;
    for(const name of names){
      if(voices.has(name))continue;
      const node=new Audio();
      node.preload='auto';
      node.src=new URL('./sounds/'+name+'.wav',import.meta.url).href;
      voices.set(name,node);
    }
  }
  function play(name){
    if(!enabled||document.hidden)return;
    try{
      const a=voices.get(name);if(!a)return;
      if(!a.paused)a.currentTime=0;
      a.play()?.catch(()=>{});
    }catch{}
  }
  prepare();
  return {
    get enabled(){return enabled},
    toggle(){
      enabled=!enabled;
      try{localStorage.setItem('gp.sound',enabled?'on':'off')}catch{}
      if(enabled)prepare();else for(const node of voices.values())node.pause();
      return enabled;
    },
    tick:()=>play('tick'),stick:()=>play('stick'),tear:()=>play('tear'),chime:()=>play('chime')
  };
})();
