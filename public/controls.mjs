import {esc,button,icon,$,$$} from './icons.mjs';
import {modules,isFloating,viewDay,parseTime,shiftDate,getBeijingNow} from './core.mjs';
import {findById,searchState} from './changes.mjs';
import {dateText,sourceName,weekView} from './views.mjs';
import {drawIn,fadeOut,nudge,quiet} from './motion.mjs';

const menu=$('#popup'),modal=$('#dialog'),form=$('#dialogForm');
let origin=null,back=null,handler=null,toastTimer,toastAction=[],active=false;
export function toast(message,buttons=[],duration=5400){
  const bar=$('#toast');
  clearTimeout(toastTimer);
  toastAction=buttons;
  $('#toastMsg').textContent=message;
  $('#toastButtons').innerHTML=buttons.map(([title],i)=>`<button data-toast="${i}">${esc(title)}</button>`).join('');
  bar.hidden=false;
  drawIn(bar);
  toastTimer=setTimeout(hideToast,duration);
}
export function hideToast(){
  const el=$('#toast');
  clearTimeout(toastTimer);
  if(el.hidden)return;
  fadeOut(el,()=>{el.hidden=true;toastAction=[]});
}
$('#toast').addEventListener('mouseenter',()=>clearTimeout(toastTimer));
$('#toast').addEventListener('mouseleave',()=>{clearTimeout(toastTimer);toastTimer=setTimeout(hideToast,2800)});
$('#toast').addEventListener('click',e=>{
  const b=e.target.closest('[data-toast]');
  if(!b)return;
  const fn=toastAction[+b.dataset.toast]?.[1];
  hideToast();fn?.();
});
export function menuItem(key,name,label,attrs='',state=''){
  return `<button type="button" class="opt ${state}" data-act="${key}" ${attrs}>
    ${name?icon(name,16):''}<span>${esc(label)}</span>${state==='chosen'?icon('check',16):''}</button>`;
}
export function hideMenu(focus=false){
  if(!origin)return;
  const old=origin;origin=null;old.setAttribute('aria-expanded','false');
  if(menu.matches(':popover-open'))menu.hidePopover();
  if(focus&&old.isConnected)old.focus({preventScroll:true});
}
export function pop(el,content,focus=false){
  if(origin===el){hideMenu();return;}
  hideMenu();
  origin=el;el.setAttribute('aria-expanded','true');
  menu.innerHTML=content;
  menu.style.transform='none';
  menu.showPopover();
  const r=el.getBoundingClientRect(),h=menu.offsetHeight,w=menu.offsetWidth;
  menu.style.left=Math.max(10,Math.min(innerWidth-w-12,r.right-w))+'px';
  menu.style.top=Math.max(10,Math.min(innerHeight-h-10,r.bottom+7+h>innerHeight-9&&r.top>h+13?r.top-h-7:r.bottom+7))+'px';
  drawIn(menu);
  if(focus)menu.querySelector('.chosen,button')?.focus({preventScroll:true});
}
export function menuFor(el,record,day) {
  const {slot,id,item:a}=record,attrs=`data-id="${esc(id)}"`;
  const opt=(key,ico,text,cls)=>menuItem(key,ico,text,attrs,cls);
  const action=['actions','schedule'].includes(slot),step=slot==='steps';
  const more=[
    action||step?opt('done','done','Mark complete'):'',
    action?opt('pin','pin',id===day.pin?'Unpin':'Set as Main Line'):'',
    opt('edit','pen',slot==='floors'?'Edit floor':'Edit Spacing'),
    ['vault','steps'].includes(slot)?opt('copy','plus','Copy Action to Today'):'',
    action?opt('defer','calendar','For the next day'):'',
    slot!=='floors'?opt('move','move','Retune to…'):'',
    '<hr>',opt('delete','trash',slot==='floors'?'Delete floor':'Remove Intuitive Signs','danger')
  ];
  pop(el,more.join(''));
}
export function categories(el,mode,current,id=''){
  const opt=(mod,title)=>menuItem(mode,'',title,`data-mod="${mod}" data-id="${esc(id)}"`,mod===current?'chosen':'');
  pop(el,(mode==='choose'?opt('auto','Auto')+'<hr>':'')+modules.map(m=>opt(m,m)).join(''));
}
export function durations(el,current){
  pop(el,['15min','30min','45min','1h','2h','Multiple days'].map(v=>menuItem('setDuration','clock',v,`data-dur="${v}"`,v===current?'chosen':'')).join('')+'<hr>'+menuItem('customDuration','pen','Custom Time')+menuItem('setDuration','restart','Auto Recognition','data-dur=""'));
}
document.addEventListener('pointerdown',e=>{
  if(origin&&!menu.contains(e.target)&&!origin.contains(e.target))hideMenu();
},true);
window.addEventListener('scroll',()=>hideMenu(),{passive:true});
window.addEventListener('resize',()=>hideMenu());
document.addEventListener('keydown',e=>{
  if(!origin)return;
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();hideMenu(true);}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    const btns=$$('button',menu);
    let k=btns.indexOf(document.activeElement);
    k=k===-1&&e.key==='ArrowUp'?0:k;
    e.preventDefault();btns[(k+(e.key==='ArrowDown'?1:-1)+btns.length)%btns.length]?.focus();
  }
  if(e.key==='Tab')setTimeout(()=>{if(!menu.contains(document.activeElement))hideMenu()},0);
},true);

export const field=(name,title,value='',type='text',attrs='')=>`<label class="field"><span>${esc(title)}</span>${type==='textarea'?`<textarea name="${name}" rows="3" maxlength="12000" ${attrs}>${esc(value)}</textarea>`:`<input type="${type}" name="${name}" value="${esc(value)}" ${attrs}>`}</label>`;
export const dialogError=msg=>{
  const issue=$('#formError');
  if(issue){issue.textContent=msg;issue.hidden=false;nudge(issue);}
};
export function closeDialog(immediate=false){
  if(!modal.open)return;
  const exit=()=>{
    modal.close();
    form.innerHTML='';active=false;handler=null;
    if(back?.isConnected)back.focus({preventScroll:true});
    back=null;
  };
  if(immediate)exit();else fadeOut(form,exit);
}
export function dialog(title,body,onSubmit=null,{submit='Save',danger=false,className='',focus=''}={}){
  hideMenu();
  if(!modal.open)back=document.activeElement;
  handler=onSubmit;active=true;
  modal.className=className;
  form.innerHTML=`<div class="dialog-head row"><h2 id="dialogTitle">${esc(title)}</h2>${button('dismiss','Close','close')}</div>
    <div class="dialog-content">${body}<p id="formError" class="form-error" role="alert" hidden></p></div>
    ${onSubmit?`<div class="dialog-actions"><button type="button" class="minor" data-act="dismiss">Cancel</button><button type="submit" class="btn ${danger?'red':'black'}">${esc(submit)}</button></div>`:''}`;
  if(!modal.open)modal.showModal();
  form.scrollTop=0;
  drawIn(form);
  (focus?$(focus,form):$('textarea,input,[autofocus]',form)||$('.dialog-head button',form))?.focus({preventScroll:true});
}
modal.addEventListener('cancel',e=>{e.preventDefault();closeDialog()});
modal.addEventListener('click',e=>{if(e.target===modal)closeDialog()});
form.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.isComposing&&handler){e.preventDefault();form.requestSubmit();}
});
form.addEventListener('submit',e=>{
  e.preventDefault();
  if(!handler||!active)return;
  const data=Object.fromEntries(new FormData(form).entries());
  const submit=handler;
  try{
    const result=submit(data);
    if(result!==false&&submit===handler)closeDialog(true);
  }catch(e){dialogError(e.message);}
});
export function openEditor(record,save,caption=''){
  const {item:a,slot}=record;
  let body='';
  const floor=slot==='floors'||slot==='summit',sched=slot==='schedule';
  body+=field('text',floor?'Name':'Stories',floor?a.name:a.text,'textarea','required');
  if(floor)body+=field('era','Time frame',a.era||'','text','maxlength="160"')+field('why','Why did you do it',a.why||'','textarea');
  if(['actions','schedule','steps','tomorrow'].includes(slot)){
    body+='<div class="formline">'+(sched||slot==='tomorrow'?field('time','Beijing Time Voice to Fill)',isFloating(a)?'':a.time||'','time'):'')+
      field('dur','Expected duration',a.dur||'30min','text','maxlength="40" required')+'</div>';
  }
  if(sched)body+='<label class="field"><span>Business statistics</span><select name="business">'+[['auto','Identification by Content'],['yes','Into business'],['no','Not included in business']].map(([v,l])=>`<option value="${v}" ${(a.business==null?'auto':a.business?'yes':'no')===v?'selected':''}>${l}</option>`).join('')+'</select></label>';
  dialog(caption||(floor?slot==='summit'?'Edit Mountain Top Targets':'Edit floor':sched?'Edit the schedule':'Edit Spacing'),body,data=>{
    data.text=data.text?.trim();if(!data.text)throw Error('Please fill in the contents');
    return save(data);
  });
}
export function resultDialog(item,save){
  dialog('Recording results',`<p class="hint">${esc(item.text)}</p>`+field('result','Actual delivery or feedback',item.result||'','textarea','placeholder="For example, send out a first version of the sample, waiting for the client to confirm the end of the film. "')+
    field('followUp','Leave the follow-up for the next day choice to fill out)','','text','maxlength="12000" placeholder="For example, I’ll ask for the end of the client’s film at 10:00 tomorrow morning"')+
    '<p class="hint summary-note">You will also have a plan for tomorrow. </p>',save);
}
export function searchDialog(state,ui,choose){
  dialog('Search for Indentations',`<div class="search-input">${icon('search',19)}<input type="search" id="query" placeholder="Enter keyword, date or result…" autocomplete="off" aria-label="Search for all handy signatures"></div><div id="matches" role="list"></div>`,null,{className:'search-modal'});
  const input=$('#query'),items=$('#matches');
  let matches=[],at=0;
  const mark=()=>$$('[data-hit]',items).forEach((e,i)=>e.classList.toggle('picked',i===at));
  const draw=()=>{
    at=0;
    const query=input.value.trim();
    matches=searchState(state,query,ui.date).slice(0,60);
    items.innerHTML=matches.map(({mod,item:a,date,slot},i)=>{
      const when=slot==='vault'?(a.ymd||a.date||''):slot==='steps'||slot==='floors'?'Roadmap':date;
      return `<button role="listitem" type="button" data-hit="${i}">${icon(a.done?'done':'note',17)}
        <div><span>${esc(a.text||a.name)}</span><small>${esc(mod)} · ${esc(when)}${a.done?' · Done':''}${a.result?' · '+esc(a.result):''}</small></div>${icon('enter',15)}</button>`;
    }).join('')||'<p class="soft-line">No match</p>';
    items.scrollTop=0;mark();
  };
  function pick(i){if(matches[i]){closeDialog(true);choose(matches[i]);}}
  items.onclick=e=>{const hit=e.target.closest('[data-hit]');if(hit)pick(+hit.dataset.hit);};
  input.oninput=draw;
  input.onkeydown=e=>{
    if(!matches.length||e.isComposing)return;
    if(e.key==='Enter'){e.preventDefault();pick(at);}
    if(['ArrowDown','ArrowUp'].includes(e.key)){
      e.preventDefault();at=(at+matches.length+(e.key==='ArrowDown'?1:-1))%matches.length;mark();
      items.children[at]?.scrollIntoView({block:'nearest'});
    }
  };
  draw();
}
