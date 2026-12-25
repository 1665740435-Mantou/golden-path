import {icon,esc,$,$$} from './icons.mjs';
import {getBeijingNow,viewDay,dayStats,modules,resolveInput,durationMinutes,parseDuration} from './core.mjs';
import {labels,tabsView,heroView,counter,dayBodyView,agendaView,reviewView,towerView,vaultView,clockText} from './views.mjs';
import {underline,reflow,flipNumber,route,quiet,reveal,drawIn} from './motion.mjs';
import {SoundFX} from './sound.mjs';
const cache=new WeakMap(),drafts=new Map();
function paint(el,content){
  if(cache.get(el)===content)return false;
  el.innerHTML=content;
  cache.set(el,content);
  return true;
}
// Keep unchanged cards, including text selection and local focus, in place.
// Sorting, filtering and completion should not rebuild a whole notebook.
const slots=new WeakMap();
function paintCards(root,{cards,empty}){
  let known=slots.get(root);
  if(!known){known=new Map();slots.set(root,known);}
  const next=new Set(cards.map(c=>c.key));
  for(const [key,e] of known)if(!next.has(key)){
    e.node.remove();known.delete(key);
  }
  if(!cards.length){paint(root,empty);return;}
  if(cache.has(root)){root.replaceChildren();cache.delete(root);}
  let cursor=root.firstElementChild;
  let bundle;
  for(const {key,html} of cards){
    let prior=known.get(key);
    if(html!==prior?.html){
      const node=document.createElement('template');
      node.innerHTML=html;
      const current=node.content.firstElementChild;
      if(prior){
        if(cursor===prior.node)cursor=current;
        prior.node.replaceWith(current);
      }
      known.set(key,prior={node:current,html});
    }
    if(!cursor){
      (bundle??=document.createDocumentFragment()).append(prior.node);
    }else if(cursor===prior.node)cursor=cursor.nextElementSibling;
    else root.insertBefore(prior.node,cursor);
  }
  if(bundle)root.append(bundle);
}
function paintDaily(day,ui){
  const action=ui.tab==='act';
  $('#actArea').hidden=!action;
  $('#otherList').hidden=action;
  const view=dayBodyView(day,ui);
  if(action){
    paintCards($('#actList'),view);
    paint($('#actFoot'),view.footer);
  }else paint($('#otherList'),view);
}
let first=true,oldPage='',oldDate='',oldTab='',oldKey='';
export const mobile=matchMedia('(max-width: 780px)');
export function soundBadge(){
  const label=SoundFX.enabled?'Close Sound':'Turn on the sound',el=$('#soundBtn');
  el.title=label;el.setAttribute('aria-label',label);el.setAttribute('aria-pressed',String(SoundFX.enabled));
  el.innerHTML=icon(SoundFX.enabled?'sound':'mute');
}
export function themeBadge(){
  const dark=document.documentElement.dataset.theme==='dark';
  $('#themeBtn').innerHTML=icon(dark?'moon':'sun');
}
export function syncBadge({status,label,detail}){
  const el=$('#syncBadge');
  el.dataset.sync=status;
  el.title=detail;el.setAttribute('aria-label',detail+', View Sync Status');
  paint(el,icon(status==='issue'?'offline':'cloud',17)+'<span>'+esc(label)+'</span>');
}
export function layoutNav(instant=true) {
  for(const nav of [$('#mainNav'),$('#dayTabs'),$('#vaultTabs')])if(nav?.offsetWidth)underline(nav,instant);
}
function saveFocus(){
  const el=document.activeElement;
  if(!el||!el.closest('main'))return ()=>{};
  const d=el.dataset,id=d.id,key=d.act;
  let selector='';
  if(el.id)selector='#'+CSS.escape(el.id);
  else if(d.tab)selector=`[data-tab="${d.tab}"]`;
  else if(d.filter)selector=`[data-filter="${d.filter}"]`;
  else if(key){
    selector=`[data-act="${key}"]`+(id?`[data-id="${CSS.escape(id)}"]`:'');
    if(d.list)selector+=`[data-list="${CSS.escape(d.list)}"]`;
  }else if(el.closest('[data-floor-add]'))selector=`[data-floor-add="${CSS.escape(el.closest('[data-floor-add]').dataset.floorAdd)}"] [name="${el.name}"]`;
  const position=el.selectionStart;
  return ()=>{
    if(!selector||el.isConnected||document.activeElement!==document.body)return;
    const fresh=$(selector);
    if(!fresh?.offsetWidth)return;
    fresh.focus({preventScroll:true});
    if(position!=null)fresh.setSelectionRange(position,position);
  };
}
function navUpdate(ui,stats) {
  const values=$$('[data-count]', $('#dayTabs')).map(el=>el.textContent);
  const changed=paint($('#dayTabs'),tabsView(stats,ui.tab));
  if(changed&&values.length&&oldDate===ui.date){
    $$('[data-count]',$('#dayTabs')).forEach((el,i)=>flipNumber(el,values[i],el.textContent));
  }
  $('#pane-compass').dataset.column=ui.tab;
  $('#dayBody').hidden=ui.tab==='sched'&&mobile.matches;
  $$('#mainNav a').forEach(el=>{
    if(el.dataset.nav===ui.pane)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');
  });
}
export function render(store,ui,options={}){
  const s=store.state;
  if(!s)return;
  const restore=saveFocus();
  const now=getBeijingNow(),day=viewDay(s,ui.date);
  const switching=oldPage!==ui.pane,dateChanged=ui.date!==oldDate,tabChanged=ui.tab!==oldTab;
  const visible=$('#pane-'+ui.pane);
  document.title='Golden Path · '+labels[ui.pane];
  document.body.dataset.pane=ui.pane;
  for(const p of $$('.pane'))p.hidden=p!==visible;
  navUpdate(ui,dayStats(day));
  const scene=heroView(s,ui,now);
  const oldNumber=$('[data-number]')?.textContent;
  if(paint($('#heroBody'),scene.body)){
    if(!first&&(switching||dateChanged||scene.key!==oldKey))reveal($('.hero-main'),dateChanged?(ui.date>oldDate?12:-12):6,dateChanged?'x':'y',.26);
  }
  if(paint($('#readout'),counter(scene))&&oldNumber!=null&&!switching)
    flipNumber($('[data-number]'),oldNumber,scene.done);
  route(scene,first);
  if(ui.pane==='compass'){
    const before=$('.sched-row:is(.now,.soon) .rail-node')?.getBoundingClientRect();
    if(!$('#dayBody').hidden)paintDaily(day,ui);
    if(paint($('#agenda'),agendaView(day,ui,now))&&before?.width&&!dateChanged&&!switching){
      const active=$('.sched-row:is(.now,.soon) .rail-node');
      if(active&&active.offsetWidth&&!options.records)reveal(active,before.top-active.getBoundingClientRect().top);
    }
    const rev=reviewView(day,ui,store,now);
    paint($('#reviewHead'),rev.head);
    if(paint($('#reviewBody'),rev.body)&&options.review)drawIn($('#reviewBody'));
    if(tabChanged&&!first&&!switching)reveal(ui.tab==='sched'?$('#agenda'):$('#dayBody'),oldTab==='refl'||ui.tab==='act'?-10:10,'x',.22);
  }
  if(ui.pane==='map'){
    for(const form of $$('[data-floor-add]')){
      drafts.set(form.dataset.floorAdd,[form.elements.step.value,form.elements.dur.value]);
    }
    const {head,body}=towerView(s,ui);
    paint($('#mapHead'),head);
    if(paint($('#towerStack'),body)){
      for(const [id,[value,dur]] of drafts){
        const f=$(`[data-floor-add="${CSS.escape(id)}"]`);
        if(f){f.elements.step.value=value;f.elements.dur.value=dur;}
      }
    }
  }
  if(ui.pane==='vault'){
    const {head,body}=vaultView(s,ui);
    paint($('#vaultTabs'),head);
    const filter=$('#vaultSearch');
    if(filter.value!==ui.vaultQ&&document.activeElement!==filter)filter.value=ui.vaultQ;
    paintCards($('#vaultGrid'),body);
  }
  layoutNav(first);
  if(!first&&switching)reveal(visible,Object.keys(labels).indexOf(oldPage)<Object.keys(labels).indexOf(ui.pane)?14:-14,'x',.29);
  else if(!first&&dateChanged)reveal(visible,ui.date>oldDate?10:-10,'x',.19);
  else if(!switching&&!tabChanged&&options.records)reflow(options.records,options.depart?.1:0);
  oldPage=ui.pane;oldDate=ui.date;oldTab=ui.tab;oldKey=scene.key;first=false;
  restore();
}
export function contextModule(ui){
  if(ui.pane==='vault')return ui.filter==='All'?'Ideas':ui.filter;
  if(ui.pane==='map')return 'Goals';
  return 'auto';
}
export function composerValues(ui){
  const text=$('#padIn').value.trim();
  const mod=ui.mod||contextModule(ui);
  return resolveInput({text,mod,dur:ui.dur||undefined});
}
export function predict(ui,now=getBeijingNow()){
  let mod=ui.mod||contextModule(ui),dur=ui.dur||'30min',time='',message='',error=false;
  const v=$('#padIn').value.trim();
  const date=ui.date!==now.ymd&&ui.pane==='compass'?ui.date.slice(5).replace('-','month')+' day':'';
  if(v){
    try{({mod,time,dur}=composerValues(ui));}
    catch(e){message=e.message;error=true;}
  }
  const [cat,durEl]=[$('#catBtn'),$('#durBtn')];
  const label=mod==='auto'?'Auto':mod;
  const dLabel=dur.replace(/^(\d+)(min|h)$/,'$1 $2');
  paint(cat,icon('tag',16)+`<span>${esc(label)}</span>`+icon('down',14));
  cat.classList.toggle('on',mod!=='auto');
  cat.title=ui.mod?'Modify Sub-Category':mod!=='auto'?'Automatically recommended, category may be modified':'Auto';
  const timed=!['Ideas','Lessons','Reflections'].includes(mod);
  durEl.hidden=!timed;
  durEl.previousElementSibling.hidden=!timed;
  if(timed){
    paint(durEl,icon('clock',16)+`<span>${esc(dLabel)}</span>`+icon('down',14));
    durEl.classList.toggle('on',!!ui.dur||!!parseDuration(v));
  }
  const tip=$('#predict');
  const temporal=mod==='Tomorrow'?'Catch the next day':time?'Schedule time':'';
  if(!error&&v&&(time||date))message=[date,temporal,time].filter(Boolean).join(' · ');
  tip.hidden=!message;
  tip.textContent=message;
  tip.classList.toggle('invalid',error);
  $('#padIn').placeholder=(date?'Write '+date+' · ':'')+(ui.pane==='map'?'Just a little step on the current floor':ui.pane==='vault'?'Take a little inspiration or a note':ui.mod==='Client work'?'For example, send a sample to a client':ui.mod==='Tomorrow'?'A plan for tomorrow':ui.mod==='Reflections'?'Where’s it stuck today? What’s next?':ui.mod==='Schedule'?'For example, at 3:30 p.m., with the client on the draft':mobile.matches?'Write it with your hand, and sort it automatically':'Add a task, such as 3:30 PM replay review');
}
