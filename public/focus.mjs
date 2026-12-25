import {button,icon,esc,$,$$} from './icons.mjs';
import {clockText} from './views.mjs';
import {durationMinutes,getBeijingNow,viewDay,workItems} from './core.mjs';
import {getSaved,save} from './sync.mjs';
import {SoundFX} from './sound.mjs';
import {dialog,toast} from './controls.mjs';
import {drawIn,celebrate} from './motion.mjs';
const key='gp.focus.2';
const dock=$('#focusDock');
const left=f=>f.until?Math.max(0,f.until-Date.now()):f.remaining;
const task=(store,f)=>workItems(viewDay(store.state,f.date)).find(x=>x.id===f.id&&!x.done);
function display(f){
  const ms=left(f);
  const time=clockText(Math.ceil(ms/1000));
  $$('.countdown').forEach(el=>{if(el.textContent!==time)el.textContent=time});
  $$('.timer-dial').forEach(el=>el.style.setProperty('--turn',String((1-ms/f.total)*360)+'deg'));
}
export function focusControls(store,ui,refresh,complete){
  const commit=f=>{
    ui.focus=f;
    save(key,f);
    draw(true);refresh();
  };
  const draw=(motion=false)=>{
    const f=ui.focus,a=f&&store.state?task(store,f):null;
    if(f&&!a){
      // Another tab may announce a timer before its note has synced.
      if(!store.online||store.issue||store.queue.length&&getSaved(key)?.id!==f.id){dock.hidden=true;return;}
      ui.focus=null;
      save(key,null);
    }
    if(!a){dock.hidden=true;return;}
    const title=f.finished?'This round is over':f.until?'Focus':'Paused';
    const stamp=title+'|'+a.text;
    if(stamp!==dock.dataset.stamp||dock.hidden){
      dock.dataset.stamp=stamp;
      dock.innerHTML=`<button class="focus-open" data-act="focusOpen" title="View Focus">
        <i class="timer-dial"></i><span><small>${title}</small><b class="countdown"></b></span>
        <span class="focus-label">${esc(a.text)}</span>
       </button>${!f.finished?button('pause',f.until?'Pause':'Continue',f.until?'pause':'start','',16):button('restartFocus','One more round','restart','',16)}
       ${button('finishFocus','Sign when finished','check','',17)}${button('stop','End of focus','close','',16)}`;
      dock.hidden=false;
      if(motion)drawIn(dock);
    }
    display(f);
  };
  const start=(id,date,total)=>{
    const f={id,date,total,until:Date.now()+total,remaining:total,finished:false};
    commit(f);SoundFX.tick();
  };
  function begin(item,date){
    const total=Math.min(180,Math.max(1,durationMinutes(item.dur)||15))*60000;
    if(ui.focus&&ui.focus.id!==item.id&&!ui.focus.finished){
      dialog('Toggle Focus Tasks?','<p>This is the end of the current time. Your task will stay in the list. </p>',()=>start(item.id,date,total),{submit:'Toggle Tasks'});
    }else start(item.id,date,total);
  }
  function act(name){
    const f=ui.focus;
    if(!f)return;
    const a=task(store,f);if(!a){commit(null);return;}
    switch(name){
      case 'focusOpen':
        dialog('Focus on timing',`<p class="focus-excerpt">${esc(a.text)}</p><div class="big-timer"><i class="timer-dial"></i><strong class="countdown"></strong></div>
        <p class="hint">${f.finished?'Timer finished. Mark the task complete when ready. ':'You’ll be sure to finish the time. '}</p>
        <div class="dialog-actions">
        <button type="button" class="minor" data-act="stop">End Time</button>
        ${f.finished?'<button type="button" class="btn" data-act="restartFocus">One more round</button>':'<button type="button" class="btn" data-act="pause">'+(f.until?'Pause':'Continue')+'</button>'}
        <button type="button" class="btn black" data-act="finishFocus">Sign when finished</button></div>`);
        display(f);break;
      case 'pause':
        if(!f.finished)commit(f.until?{...f,remaining:left(f),until:null}:{...f,until:Date.now()+f.remaining});break;
      case 'restartFocus':start(f.id,f.date,f.total);break;
      case 'finishFocus':complete(f.id,f.date);break;
      case 'stop':{
        const ms=left(f);
        commit(null);
        toast('Time’s over. Sign and keep',[['Restore',()=>commit({...f,remaining:ms,until:f.until?Date.now()+ms:null})]]);
        break;
      }
    }
  }
  const tick=()=>{
    const f=ui.focus;
    if(!f||!store.state||document.hidden)return;
    if(!f.finished&&left(f)<=0){
      commit({...f,remaining:0,until:null,finished:true});
      if(!document.hidden){SoundFX.chime();celebrate(dock);}
      if(document.querySelector('.big-timer'))act('focusOpen');
    }else display(f);
  };
  ui.focus=getSaved(key);
  window.addEventListener('storage',e=>{if(e.key===key&&store.state){ui.focus=getSaved(key);draw();refresh();}});
  document.addEventListener('visibilitychange',tick);
  setInterval(tick,500);
  return {draw,begin,act};
}
