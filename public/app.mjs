import {$,$$,button,icon,decorate,esc} from './icons.mjs';
import {getBeijingNow,viewDay,dayStats,workItems,orderedSchedule,shiftDate,checkDate,currentFloor,isFloorDone,resolveInput,modules,minutes,pad} from './core.mjs';
import {plan,findById,inverse,planBatch} from './changes.mjs';
import {DeskStore,getSaved,save} from './sync.mjs';
import {landscape} from './landscape.mjs';
import {labels,tabs,locationFor,sourceName,weekView,dateText} from './views.mjs';
import {render,mobile,layoutNav,soundBadge,themeBadge,syncBadge,predict,composerValues,contextModule} from './render.mjs';
import {SoundFX} from './sound.mjs';
import {fan,fold,growBars,mark,positions,lift,land,cancelFlights,cornerGesture,celebrate,connectLandscape,nudge,quiet} from './motion.mjs';
import {toast,hideToast,menuFor,categories,durations,pop,menuItem,hideMenu,dialog,field,closeDialog,dialogError,openEditor,resultDialog,searchDialog} from './controls.mjs';
import {focusControls} from './focus.mjs';

const now=getBeijingNow(),navHash=()=>Object.keys(labels).includes(location.hash.slice(1))?location.hash.slice(1):'compass';
const ui={date:now.ymd,now:now.ymd,pane:navHash(),tab:'act',mod:null,dur:'',filter:'All',vaultQ:'',
  expanded:new Set(),open:new Set(),spread:getSaved('gp.reviews.open')!==false,reviewing:null,focus:null};
const stack=[];
function turnReviews(spread){
  fan(spread,()=>{
    ui.spread=spread;save('gp.reviews.open',spread);
    redraw();
  });
  SoundFX.tick();
}
const store=new DeskStore(resync,syncBadge);
const timer=focusControls(store,ui,()=>redraw(),(id,date)=>mutate({type:'done',id,date}));
const day=()=>viewDay(store.state,ui.date);
let draftScope='';
const keepDraft=()=>{
  if(!draftScope)return;
  const text=$('#padIn').value;
  try{
    if(text)sessionStorage.setItem(draftScope,JSON.stringify({text,mod:ui.mod,dur:ui.dur}));
    else sessionStorage.removeItem(draftScope);
  }catch{}
};
function restoreDraft(){
  const scope='gp.draft.'+ui.pane+(ui.pane==='compass'?'.'+ui.date:'');
  if(scope===draftScope)return;
  draftScope=scope;
  let draft=null;
  try{draft=JSON.parse(sessionStorage.getItem(scope))}catch{}
  $('#padIn').value=draft?.text||'';
  ui.mod=draft?.mod||null;ui.dur=draft?.dur||'';
}
function composer(){
  predict(ui);keepDraft();
}
const atDate=()=>ui.pane==='compass'?ui.date:getBeijingNow().ymd;
const get=(id,date=atDate())=>findById(store.state,date,id);
const matches=id=>id&&$(`.pane:not([hidden]) [data-key="${CSS.escape(id)}"]`);
const inView=el=>el?.offsetWidth&&el.getBoundingClientRect().top>document.querySelector('header').offsetHeight&&el.getBoundingClientRect().bottom<innerHeight-30;
const focusEl=el=>{el?.focus({preventScroll:true}); if(el&&!inView(el))el.scrollIntoView({behavior:quiet()?'instant':'smooth',block:'center'});};
function redraw(options={}){
  restoreDraft();
  render(store,ui,options);
  composer();
  timer.draw();
}
function resync(reason){
  if(!store.state)return;
  const oldDate=ui.now;
  ui.now=getBeijingNow().ymd;
  if(oldDate!==ui.now&&ui.date===oldDate&&!$('#dialog').open&&!$('#padIn').value){
    ui.date=ui.now;ui.open.clear();
  }
  const alert=$('#warning');
  alert.hidden=!store.issue;
  if(store.issue&&!store.conflict)alert.textContent='Could not close temporary folder: %s. ';
  if(store.issue&&store.conflict)alert.innerHTML='One record conflicts with changes to other windows, content retained. <button data-act="sync" class="link">Reconciliation of changes</button>';
  if(reason==='conflict'||store.issue)stack.length=0;
  redraw(reason==='remote'&&!store.issue?{records:positions()}:{});
}
function setPane(pane,{scroll=false,history=true}={}){
  if(!Object.hasOwn(labels,pane))return;
  if(pane!==ui.pane){cancelFlights();if(!$('#padIn').value.trim())ui.mod=null;ui.pane=pane;}
  if(history&&navHash()!==pane)window.history.pushState(null,'','#'+pane);
  if(scroll)window.scrollTo({top:0,behavior:'instant'});
}
function setTab(tab) {
  ui.tab=tab==='sched'&&!mobile.matches?'act':tab;
  if(!$('#padIn').value.trim())ui.mod=null;
}
function setDate(date){
  checkDate(date);if(date===ui.date&&ui.pane==='compass')return;
  cancelFlights();hideMenu();
  ui.open.clear();setPane('compass');ui.date=date;ui.mod=null;
  redraw();SoundFX.tick();
}
function routeTo(record){
  const {mod,date,floor,id,item}=record;
  const target=locationFor(mod);
  setPane(['map','vault'].includes(target)?target:'compass');
  if(ui.pane==='compass'){
    if(date!==ui.date){ui.date=date;ui.open.clear();}
    if(target!=='sched'||mobile.matches)setTab(target);
    if(item?.done)ui.open.add(target);
  }else if(ui.pane==='map'){
    if(floor){ui.expanded.add(floor);if(item?.done)ui.open.add('floor-'+floor);}
    if(mod==='Milestone')ui.expanded.add(id);
  }else{ui.filter='All';ui.vaultQ='';}
}
function locate(record,flash=true) {
  routeTo(record);redraw();
  const el=matches(record.id)||matches(record.id+'-done')||matches('floor-'+record.id);
  if(!el)return;
  if(!inView(el))el.scrollIntoView({behavior:quiet()?'instant':'smooth',block:'center'});
  if(flash)mark(el);
}
function directInput(mod){
  if(mod)ui.mod=mod;
  composer();focusEl($('#padIn'));
}
function warning(e){
  if($('#dialog').open)dialogError(e.message);
  else toast(e.message||'Operation not completed');
}
function guard(row){
  const fresh=get(row.id,row.date);
  if(row.slot!==fresh.slot||JSON.stringify(row.item)!==JSON.stringify(fresh.item)){
    throw Error('This is a modified signature. Please copy your contents and check the latest version after closing. ');
  }
}
function undoLast(){
  const last=stack.at(-1);
  if(!last)return;
  try{
    const records=positions();
    const changes=inverse(last.changes);
    store.edit(changes);stack.pop();
    if(last.action==='take'&&last.date===ui.date)setTab('hand');
    if(last.action==='done'&&last.floor)ui.expanded.add(last.floor);
    redraw({records});SoundFX.stick();
    const restored=changes.find(c=>c.after?.id&&!c.after.done);
    if(restored)land(matches(restored.id));
    toast('Undoed'+last.label,[],2800);
  }catch(e){
    if(e.status===409)stack.pop();
    warning(e);
  }
}
function remember(changes,label,extra={}){
  stack.push({changes,label,...extra});if(stack.length>40)stack.shift();
}
function mutate(command,options={}){
  const cmd={date:atDate(),...command};
  const before=store.state;
  const {changes,...info}=plan(before,cmd);
  if(!changes.length){toast('No change in content');return;}
  const {type,id,date}=cmd;
  const isBiz=info.mod==='Client work'||info.business;
  const floorChange=changes.find(c=>c.slot==='steps');
  const wasFloor=floorChange&&before.floors.find(x=>x.id===floorChange.floor);
  const isDeparture=['done','remove','take','move'].includes(type);
  const records=positions();
  const node=matches(id);
  let sheet=options.layer;
  if(!sheet&&isDeparture&&node)sheet=lift(node);
  try{store.edit(changes);}catch(e){sheet?.end();throw e;}
  if(sheet)sheet.finish(true,type==='done');
  const end=store.state;
  const afterFloor=floorChange&&end.floors.find(x=>x.id===floorChange.floor);
  const climbed=type==='done'&&afterFloor&&isFloorDone(afterFloor)&&!isFloorDone(wasFloor);
  const allDone=climbed&&!currentFloor(end);
  const firstAction=type==='done'&&!floorChange&&dayStats(viewDay(end,date)).done===1;
  const added=['add','copy','move','take','floor'].includes(type);
  const msg={add:'Added to '+info.mod,copy:'Copyed to'+info.mod,take:'Received'+info.mod,move:'Moved to'+info.mod,done:'Done',undo:'Paste',edit:cmd.result!==undefined?'Saved Result':'Saved Changes',floor:'New floor added',summit:'Mountaintop Targets Updated',pin:'Set as Main Line',unpin:'Main Line Undoed',remove:'Deleted'}[type];
  const label={add:'Add a new PS',copy:'Copy',take:'Catch the plan',move:'Move On-Stand',done:'Done',undo:'Paste',edit:'Modify',floor:'Add milestone',summit:'Mountaintop Modification',pin:'Set Main Line',unpin:'Unpin',remove:'Delete'}[type];
  remember(changes,label,{action:type,date,floor:floorChange?.floor});
  if(type==='floor')ui.expanded.add(info.id);
  if(afterFloor&&(added||type==='undo'))ui.expanded.add(afterFloor.id);
  if(climbed&&currentFloor(end))ui.expanded.add(currentFloor(end).id);
  let entry;
  if(added){
    entry=get(info.id,date);
    if(options.reveal&&ui.pane==='compass'&&['act','sched','hand','refl'].includes(locationFor(info.mod))){
      if(info.mod!=='Schedule'||mobile.matches)setTab(locationFor(info.mod));
    }
    if(options.reveal&&ui.pane==='vault'&&info.mod!==ui.filter)ui.filter='All';
  }
  const shouldCelebrate=climbed||firstAction;
  const stampTarget=climbed?matches('floor-'+afterFloor.id):node;
  if(shouldCelebrate)celebrate(stampTarget);
  if(isDeparture)SoundFX.tear();else if(['pin','unpin'].includes(type))SoundFX.tick();else SoundFX.stick();
  if(shouldCelebrate)SoundFX.chime();
  redraw({records,depart:!!sheet});
  const buttons=[];
  if(added||type==='undo'){
    const item=matches(info.id)||matches('floor-'+info.id);
    if(item&&item.offsetWidth)land(item,!!options.print);
    if(added&&!inView(item))buttons.push(['View',()=>locate(get(info.id,date))]);
  }
  if(type==='done'&&isBiz)buttons.push(['Results-based',()=>editResult(get(id,date))]);
  if(type==='add'&&entry?.slot!=='floors')buttons.push(['Change',()=>moveDialog(get(info.id,date))]);
  buttons.push(['Undo',undoLast]);
  const confirmation=info.followUp?'Outcomes and follow-up tomorrow are saved':allDone?'All floors cleared. Top of the roof!':climbed?'This level is cleared':firstAction?'First one today. Done':msg;
  toast(confirmation,buttons,6200);
  return info;
}
function submitNote(){
  const input=$('#padIn');
  if(!input.value.trim()){nudge(input);input.focus();return;}
  try{
    const {mod,text,time,dur}=composerValues(ui);
    const date=atDate();
    mutate({type:'add',text,mod,dur,date,...(time?{time}:{})},{reveal:true,print:true});
    input.value='';ui.mod=null;ui.dur='';composer();input.focus({preventScroll:true});
  }catch(e){warning(e);nudge($('#composer'));}
}
function batchCapture(texts){
  const date=atDate(),mod=ui.mod||contextModule(ui),dur=ui.dur||undefined;
  const rows=texts.map(text=>resolveInput({text,mod,dur}));
  if(rows.length>80)throw Error('A maximum at once 80 Bar, paste in batch');
  dialog('Put it on the strip',`<p class="hint">${esc(dateText(date))} · ${rows.length} Opens a handy note. Cancel it and you can continue editing the original text. </p>
    <ul class="batch">${rows.map(x=>`<li><strong>${esc(x.mod)} ${esc(x.time)}</strong>${esc(x.text)}</li>`).join('')}</ul>`,()=>{
    const {changes}=planBatch(store.state,rows,date);
    const records=positions();store.edit(changes);remember(changes,'Bulk Record');
    $('#padIn').value='';ui.mod=null;ui.dur='';redraw({records});SoundFX.stick();
    toast('Added '+rows.length+' Jang Pil-song',[['Undo',undoLast]]);
  },{submit:'Put it on '+rows.length+' Chang'});
}

function editResult(row){
  resultDialog(row.item,data=>{guard(row);mutate({type:'edit',id:row.id,date:row.date,...data});});
}
function moveDialog(row) {
  dialog('Paste to other plates',`<p class="hint">${esc(row.item.text)}</p>
   <label class="field"><span>Block</span><select name="mod">${modules.map(x=>`<option ${x===row.mod?'selected':''}>${x}</option>`).join('')}</select></label>`,
    data=>{guard(row);if(data.mod!==row.mod)mutate({type:'move',id:row.id,date:row.date,...data})});
}
function quickSchedule(){
  const n=getBeijingNow(),date=ui.date;
  const value=date===n.ymd&&(n.h<23)?pad(n.h+1)+':00':'09:00';
  openEditor({slot:'schedule',item:{time:value,text:'',dur:'30min'}},data=>{
    mutate({type:'add',mod:'Schedule',date,...data},{reveal:true});
  },'Add Schedule · '+dateText(date));
}
function showReviewChooser(){
  const date=ui.date,day=viewDay(store.state,date);
  const empty=!day.actions.length&&!day.schedule.some(x=>!x.curfew)&&!day.reflections.length&&!day.tomorrow.length&&!day.yesterday.some(x=>x.taken);
  const localOnly=store.localOnly||empty;
  const msg=day.reviews?.status==='generated'?'<p class="hint">The generation will replace four comments from the day. </p>':'';
  dialog('Retrospective · '+dateText(date),`${msg}
    <button class="choice" type="button" data-act="localReview"><span>${icon('note')}Local Summary</span><small>Only based on recorded progress, not calling models. </small></button>
    ${localOnly?`<p class="hint">${empty?'There was no such thing as a double model evaluation. ':'The current service only enabled local mode. '}</p>`:`<button class="choice" type="button" data-act="dualReview"><span>${icon('spark')}Bimodal comment</span><small>Through the phone Codex and Gemini command line, send the sign-off, planning, introspection and current level of progress to the model on the day. The unreturned part will indicate the local summary. </small></button>`}`);
}
async function generate(local){
  if(ui.reviewing)return;
  const target=ui.date;
  ui.reviewing=target;
  closeDialog(true);redraw();
  try{
    const rev=await store.review(target,local);
    ui.reviewing=null;
    if(target===ui.date&&ui.pane==='compass'&&!quiet()&&ui.spread){
      ui.spread=false;redraw();
      fan(true,()=>{ui.spread=true;redraw();});
    }else redraw({review:target===ui.date});
    const label=({dual:'Bimodal comment updated',local:'Local summary updated',partial:'Some comments are supplemented locally',fallback:'Model not returned, local aggregations are generated'})[rev.mode]||'Duplicate saved';
    toast((target!==ui.date?target+' · ':'')+label);
    SoundFX.chime();
  }catch(e){ui.reviewing=null;redraw();toast('Duplicate not generated · '+e.message);}
}
function syncDialog(){
  const local=store.queue.length,problem=store.issue;
  const head=`<p>${store.online?'Connected to current':'Connection to the workstation was interrupted'} · ${local?'There is '+local+' Minor changes to synchronisation':'No changes to save'}</p>
    <p class="hint">${store.auto?'Service when running, Beijing time 22:00 Automatically sorted records. ':'The current service does not enable the night automatic retrieval. '}${store.localOnly?'Main aggregation mode. ':'Bimodal comment by Codex and Gemini Command Line Generation. '}</p>`;
  const pending=store.conflict;
  let details='';
  if(problem&&pending){
    const describe=a=>!a?'Removed':typeof a==='string'?a:[a.text||a.name||'Main Line',a.result,a.time,a.dur,a.done?'Done':''].filter(Boolean).join(' · ');
    const changes=pending.changes.map(c=>[c.date,c.after===null?'Remove '+describe(c.before):describe(c.after)].join(' · ')).join('\n');
    const saved=pending.changes.map(c=>{
      if(c.slot==='pin')return viewDay(store.state,c.date).pin||'No main line specified';
      if(c.slot==='summit')return describe(store.state.summit);
      try{return describe(get(c.id,c.date).item);}catch{return 'Record moved or deleted';}
    }).join('\n');
    details=`<div class="conflict-copy"><p>${esc(problem.message)}</p>
      <div class="conflict-pair"><label class="field"><span>Current content of the workstation</span><textarea readonly rows="3">${esc(saved)}</textarea></label>
      <label class="field"><span>Your to-sync content</span><textarea readonly rows="3" aria-label="Content to be synchronized">${esc(changes)}</textarea></label></div>
      <button type="button" data-act="downloadQueue" class="link">Save copy of record to sync</button>
      <button type="button" data-act="discard" data-token="${esc(pending.token)}" class="link danger">Use saved version…</button></div>`;
  }else if(local)details=`<button data-act="downloadQueue" type="button" class="link">Save copy of record to sync</button>`;
  dialog('Sync Status',head+details+'<div class="dialog-actions"><button type="button" data-act="retry" class="btn black">Re-sync</button></div>');
}
function showKeys(){
  const pairs=[['/','Position to Handy Record'],['Enter','Put it on the sign'],['Ctrl K','Search for all records'],['Ctrl Z','Undo the last step'],['Ctrl Enter','Saves the in-the-mistresses'],['Esc','Close the float']];
  dialog('Co-signing table',`<div class="key-list">${pairs.map(([k,v])=>`<div><span>${v}</span><kbd>${k}</kbd></div>`).join('')}</div>
    <h3 class="dialog-sub">Make a little bit of the main line every day</h3>
    <p>Pointing to the main line of the day. Sign the text or drag the lower right corner and tear it down, and then put it back in ” Completed ” . Point classification changes, three points are edited, moved to tomorrow or deleted. </p>
    <p>Paste multiple lines to be viewed in bulk. The schedule with time in the handover is then followed. </p>
    <p>Focus on timing only, and do not automatically tear the job apart. Actual results can be recorded in the completed business book. </p>`);
}
function switchTab(name){
  if(name===ui.tab)return;
  cancelFlights();setTab(name);
  if(!$('#padIn').value.trim())ui.mod=({hand:'Tomorrow',refl:'Reflections',sched:'Schedule'})[name]||null;
  redraw();SoundFX.tick();
}
const onFocus=['focusOpen','finishFocus','pause','restartFocus','stop'];
async function dispatch(el,e){
  const {act,id,nav,tab,filter,mod,dur}=el.dataset;
  if(nav){e.preventDefault();if(ui.pane!==nav){setPane(nav,{scroll:true});redraw();SoundFX.tick();}return;}
  if(tab){switchTab(tab);return;}
  if(filter){
    if(ui.filter===filter)return;
    const records=positions();ui.filter=filter;ui.mod=null;redraw({records});SoundFX.tick();return;
  }
  if(!act)return;
  if(onFocus.includes(act)){
    if(act!=='focusOpen')closeDialog(true);
    timer.act(act);return;
  }
  switch(act){
    case 'sound':if(SoundFX.toggle())SoundFX.tick();soundBadge();break;
    case 'theme':{
      const pref=localStorage.getItem('gp.appearance')||'system';
      pop(el,[['system','monitor','System'],['light','sun','Light'],['dark','moon','Dark']].map(([v,i,name])=>menuItem('appearance',i,name,`data-value="${v}"`,pref===v?'chosen':'')).join(''));break;
    }
    case 'appearance':
      localStorage.setItem('gp.appearance',el.dataset.value);window.dispatchEvent(new Event('gp-appearance'));themeBadge();break;
    case 'sync':syncDialog();break;
    case 'retry':
      closeDialog(true);await store.poll(true);if(store.issue)syncDialog();else toast(!store.online?'Connection failed. Automatic retrying later':store.queue.length?'Saving records…':'Synced to home');break;
    case 'downloadQueue':{
      const blob=new Blob([JSON.stringify(store.queue,null,2)],{type:'application/json'}),a=document.createElement('a');
      a.href=URL.createObjectURL(blob);a.download='Golden Path-To Sync-'+getBeijingNow().ymd+'.json';a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),5000);break;
    }
    case 'discard':
      dialog('Use saved version?','<p>The current unsynchronized changes will be abandoned, and the other changes will continue to be checked. If you need to keep two versions, save a copy first. </p>',()=>{
        closeDialog(true);store.discardConflicts(el.dataset.token).then(ok=>{if(!ok)syncDialog();else toast('Current log of current current server maintained')}).catch(warning);
      },{submit:'Give up the change',danger:true});break;
    case 'dismiss':closeDialog();break;
    case 'keys':showKeys();break;
    case 'search':searchDialog(store.state,ui,locate);break;
    case 'prev':setDate(shiftDate(ui.date,-1));break;
    case 'next':setDate(shiftDate(ui.date,1));break;
    case 'today':setDate(getBeijingNow().ymd);break;
    case 'pickDate':
      dialog('Choose date',field('date','Beijing Date',ui.date,'date','required'),v=>{setDate(v.date);},{submit:'View'});break;
    case 'locate':locate(get(id));break;
    case 'focus':timer.begin(get(id).item,ui.date);break;
    case 'first':directInput('auto');break;
    case 'quickWork':ui.dur='15min';directInput('Client work');break;
    case 'reflection':directInput('Reflections');break;
    case 'plan':directInput('Tomorrow');break;
    case 'evening':
    case 'handoff':switchTab('hand');if(act==='evening')directInput('Tomorrow');break;
    case 'quickSchedule':quickSchedule();break;
    case 'category':categories(el,'choose',ui.mod||contextModule(ui));break;
    case 'choose':ui.mod=mod;composer();focusEl($('#padIn'));break;
    case 'duration':durations(el,ui.dur||'30min');break;
    case 'setDuration':ui.dur=dur||'';composer();focusEl($('#padIn'));break;
    case 'customDuration':
      dialog('Expected duration',field('dur','You can write 45Minutes, half a day, many days, etc',ui.dur,'text','maxlength="40" required'),v=>{ui.dur=v.dur.trim();composer();});break;
    case 'more':menuFor(el,get(id),day());break;
    case 'move':if(el.classList.contains('opt'))moveDialog(get(id));else categories(el,'relocate',get(id).mod,id);break;
    case 'relocate':if(get(id).mod!==mod)mutate({type:'move',id,mod});break;
    case 'defer':mutate({type:'move',id,mod:'Tomorrow'});break;
    case 'pin':mutate({type:day().pin===id?'unpin':'pin',id});break;
    case 'done':
    case 'undo':
    case 'take':mutate({type:act,id});break;
    case 'copy':mutate({type:'copy',id,date:getBeijingNow().ymd});break;
    case 'edit':{
      const row=get(id);openEditor(row,data=>{guard(row);mutate({type:'edit',date:row.date,id,...data});});break;
    }
    case 'result':editResult(get(id));break;
    case 'delete':{
      const row=get(id);
      if(row.slot==='floors'){
        dialog('Remove this layer?',`<p>“${esc(row.item.name)}”And of which ${row.item.subs.length} A small step will be removed together. </p>`,()=>{
          guard(row);mutate({type:'remove',id});
        },{submit:'Delete floor',danger:true});
      }else mutate({type:'remove',id});
      break;
    }
    case 'openDone':{
      const area=el.dataset.list,show=!ui.open.has(area);
      fold(`[data-key="done-${CSS.escape(area)}"]`,show,()=>{
        if(show)ui.open.add(area);else ui.open.delete(area);
        redraw();
      });
      break;
    }

    case 'summit':{
      const target=store.state.summit;
      openEditor({slot:'summit',item:target},data=>{
        if(JSON.stringify(target)!==JSON.stringify(store.state.summit))throw Error('The summit targets have been updated. Please check and try again');
        mutate({type:'summit',...data});
      });break;
    }
    case 'locateFloor':{
      const f=currentFloor(store.state);if(f)locate(get(f.id));break;
    }
    case 'newFloor':openEditor({slot:'floors',item:{name:'',era:'',why:''}},data=>{mutate({type:'floor',...data});},'Add milestone');break;
    case 'toggleFloor':{
      const expand=!ui.expanded.has(id);
      fold(`[data-floor="${CSS.escape(id)}"]`,expand,()=>{
        if(expand)ui.expanded.add(id);else ui.expanded.delete(id);
        redraw();
      });SoundFX.tick();break;
    }
    case 'vaultAdd':directInput('Ideas');break;
    case 'vaultNote':directInput('Lessons');break;
    case 'fan':turnReviews(!ui.spread);break;
    case 'review':showReviewChooser();break;
    case 'toReview':$('.reviews').scrollIntoView({block:'center',behavior:quiet()?'instant':'smooth'});break;
    case 'localReview':case 'dualReview':await generate(act==='localReview');break;
    case 'readReview':{
      if(!ui.spread){turnReviews(true);break;}
      const key=el.dataset.review,entry=day().reviews[key];
      dialog(sourceName(entry.source)+(key.endsWith('Strict')?' · Direct':' · Supportive'),`<p class="full-review">${esc(entry.text)}</p>`);break;
    }
    case 'week':dialog('Last  7 The day’s progress',weekView(store.state,ui),null,{className:'week-dialog'});growBars($$('.week-bars .bar'));break;
    case 'weekDay':closeDialog(true);setDate(el.dataset.date);break;
    case 'weekItem':closeDialog(true);locate(get(id,el.dataset.date));break;
  }
}

decorate();connectLandscape();soundBadge();themeBadge();
$('#scenery').innerHTML=landscape();
$('#composer').addEventListener('submit',e=>{e.preventDefault();if(store.state)submitNote()});
$('#padIn').addEventListener('input',composer);
$('#padIn').addEventListener('paste',e=>{
  const lines=e.clipboardData?.getData('text/plain')?.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  if(!lines||lines.length<=1||e.target.value.trim())return;
  e.preventDefault();e.target.value=lines.join(', ');composer();
  try{batchCapture(lines);}catch(error){warning(error);}
});
$('#towerStack').addEventListener('submit',e=>{
  e.preventDefault();const form=e.target,floor=form.dataset.floorAdd;
  if(!floor)return;
  const input=form.elements.step,text=input.value.trim(),dur=form.elements.dur.value.trim();
  if(!text){nudge(input);return;}
  try{
    input.value='';
    mutate({type:'add',mod:'Goals',text,dur:dur||'Multiple days',floor});
    $(`[data-floor-add="${CSS.escape(floor)}"] [name=step]`)?.focus({preventScroll:true});
  }catch(er){input.value=text;warning(er);}
});
$('#vaultHead').addEventListener('input',e=>{
  if(e.target.id!=='vaultSearch'||e.isComposing)return;
  ui.vaultQ=e.target.value;redraw();
});
document.addEventListener('compositionend',e=>{
  if(e.target.id==='vaultSearch'){ui.vaultQ=e.target.value;redraw();}
});
let composing=false,lastComposition=-100;
document.addEventListener('compositionstart',()=>{composing=true});
document.addEventListener('compositionend',()=>{composing=false;lastComposition=performance.now()});
document.addEventListener('keydown',e=>{
  if(e.isComposing||composing||e.keyCode===229||e.defaultPrevented)return;
  if(e.key==='Enter'&&performance.now()-lastComposition<32){e.preventDefault();return;}
  if(!store.state||$('#dialog').open)return;
  const typing=/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||e.target.isContentEditable;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
    e.preventDefault();hideMenu();searchDialog(store.state,ui,locate);
  }else if(e.key==='/'&&!typing&&!e.ctrlKey&&!e.altKey){
    e.preventDefault();hideMenu();directInput();
  }else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!e.shiftKey&&(!typing||e.target.id==='padIn'&&!e.target.value)){
    if(stack.length){e.preventDefault();undoLast();}
  }else if(e.key==='Escape'){
    if(typing)e.target.blur();else hideToast();
  }
});
let lastClick=null;
document.addEventListener('click',e=>{
  if(!store.state||e.defaultPrevented)return;
  const el=e.target.closest('[data-act],[data-nav],[data-tab],[data-filter]');
  if(el){
    if(el.closest('#popup'))hideMenu();
    if(el.dataset.act==='done'&&e.detail>1&&lastClick&&performance.now()-lastClick.time<315&&lastClick.id!==el.dataset.id)return;
    if(el.dataset.act==='done')lastClick={time:performance.now(),id:el.dataset.id};
    dispatch(el,e).catch(warning);return;
  }
  if(e.target.closest('button,a,input,label,select,textarea'))return;
  const card=e.target.closest('.can-tear');
  if(card&&card.dataset.id){
    if(e.detail>1&&lastClick&&performance.now()-lastClick.time<315)return;
    lastClick={time:performance.now(),id:card.dataset.id};
    try{mutate({type:'done',id:card.dataset.id});}catch(err){warning(err);}
  }
});
cornerGesture((el,layer)=>{
  try{mutate({type:'done',id:el.dataset.id},{layer});}catch(e){layer?.finish(false);warning(e);}
});
window.addEventListener('hashchange',()=>{if(!store.state)return;setPane(navHash(),{scroll:true,history:false});redraw()});
let resizeId;
window.addEventListener('resize',()=>{
  cancelAnimationFrame(resizeId);
  resizeId=requestAnimationFrame(()=>{if(store.state)layoutNav(true);});
});
mobile.addEventListener('change',()=>{if(ui.tab==='sched'&&!mobile.matches)ui.tab='act';if(store.state)redraw()});
let minuteKey=now.ymd+' '+now.hm;
function tick(){
  const t=getBeijingNow(),key=t.ymd+' '+t.hm;
  if(!store.state||key===minuteKey)return;
  minuteKey=key;
  const rolling=ui.date===ui.now&&t.ymd!==ui.now&&!$('#dialog').open&&!$('#padIn').value;
  if(rolling){ui.date=t.ymd;ui.open.clear();cancelFlights();}
  ui.now=t.ymd;redraw();
  if(rolling)store.poll(true);
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});
window.addEventListener('gp-appearance',themeBadge);
window.addEventListener('pagehide',keepDraft);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',themeBadge);
await store.open();
const firstFloor=currentFloor(store.state)||store.state.floors.at(-1);
if(firstFloor)ui.expanded.add(firstFloor.id);
resync('open');
setInterval(tick,5000);
document.fonts.ready.then(()=>layoutNav(true));
