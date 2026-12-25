import {icon,esc,button} from './icons.mjs';
import {getBeijingNow,viewDay,nextAction,dayStats,orderedSchedule,workItems,minutes,durationMinutes,isFloating,isFloorDone,currentFloor,weekReport,shiftDate,isBusiness,timeLabel} from './core.mjs';

export const labels={compass:'Today',map:'Roadmap',vault:'Library'};
export const tabs={act:'Open tasks',sched:'Schedule',hand:'Handoffs',refl:'Reflection'};
export const locationFor=mod=>({'Tasks':'act','Client work':'act','Schedule':'sched','Tomorrow':'hand','Handoffs':'hand','Reflections':'refl','Goals':'map','Milestone':'map','Lessons':'vault','Ideas':'vault'})[mod];
const dot='<i class="point"></i>';
export const iBtn=(act,title,ico,id,sz=16)=>button(act,title,ico,`data-id="${esc(id)}"`,sz);
export const dateText=(date,long=false)=>new Date(date+'T00:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric',year:long?'numeric':undefined});
const tab=(id,txt,n,current,attr='tab')=>`<button data-${attr}="${id}" aria-pressed="${id===current}" class="${id===current?'active':''}">${txt}${n==null?'':`<span class="bubble" data-count="${id}">${n}</span>`}</button>`;
export function tabsView(stats,active) {
  const counts={act:stats.actions-stats.actionsDone,sched:stats.schedule-stats.scheduleDone,hand:stats.waiting+stats.tomorrow,refl:stats.reflections};
  return '<span class="nav-line" aria-hidden="true"></span>'+Object.entries(tabs).map(([key,name])=>tab(key,name,counts[key],active)).join('');
}
const action=(act,ico,txt,cls='btn',attrs='')=>`<button type="button" data-act="${act}" class="${cls}" ${attrs}>${ico?icon(ico,16):''}${txt}</button>`;
export const clockText=secs=>String(Math.floor(secs/60)).padStart(2,'0')+':'+String(Math.max(0,secs%60)).padStart(2,'0');
const heading=(title,kicker,tools)=>`<div class="hero-main"><div class="hero-kicker">${kicker}</div><h1 title="${esc(title)}">${esc(title)}</h1></div><div class="hero-actions">${tools}</div>`;

export function heroView(state,ui,now) {
  const {date,pane,focus}=ui,today=now.ymd===date;
  const day=viewDay(state,date),stats=dayStats(day);
  const datePicker=`<div class="date-bar">${button('prev','The day before','prev','',16)}
    <button class="date-label" data-act="pickDate" title="Choose date">${dateText(date,date.slice(0,4)!==now.y)}${icon('down',14)}</button>${button('next','Next day','next','',16)}
    ${today?`<span class="clock-inline">Beijing <time data-clock>${now.hm}</time></span>`:'<button data-act="today" class="today">Back to today</button>'}
    </div>`;
  let title, tools, kicker,done=stats.done,total=stats.total,progress=total?done/total:0,caption='Done',steps=[],key='';
  if(pane==='map'){
    const floors=state.floors,cur=currentFloor(state),idx=cur?floors.indexOf(cur):floors.length;
    total=floors.reduce((a,f)=>a+f.subs.length,0);
    done=floors.reduce((a,f)=>a+f.subs.filter(x=>x.done).length,0);
    progress=floors.length?(idx+(cur?.subs.length?cur.subs.filter(x=>x.done).length/cur.subs.length:0))/floors.length:0;
    steps=floors.map((x,i)=>(i+1)/floors.length);
    title=state.summit.name;
    kicker=icon('flag',16)+'Top targets'+(state.summit.era?dot+esc(state.summit.era):'');
    tools=action('summit','pen','Edit Target','btn black')+(cur?action('locateFloor','map',`Back ${idx+1}F`,'minor'):action('newFloor','plus','Add milestone','minor'));
    caption='A little climb of the tower';
    return {body:heading(title,kicker,tools).replace('</h1>','</h1>'+ (state.summit.why&&state.summit.why!=='Edit icon custom on the right of the point'?`<p class="hero-why">${esc(state.summit.why)}</p>`:'')),progress,steps,caption,done,total,key:'map'};
  }
  if(pane==='vault'){
    const notes=state.vault.filter(x=>x.mod==='Lessons').length;
    const count=state.vault.length;
    const label=count?`${count-notes} ideas${dot}${notes} notes`:'Ideas'+dot+'Lessons';
    return {body:heading('Library',icon('vault',17)+label,action('vaultAdd','plus','Add an idea','btn black')+action('vaultNote','feather','Write a note','minor')),progress:0,steps:[],caption:'Received',done:count,total:null,key:'vault'};
  }
  const active=focus?.date===date&&workItems(day).find(a=>a.id===focus.id&&!a.done);
  const pick=active?{task:active,mod:active.mod||'Schedule',reason:focus.finished?'This round is over':focus.until?'Focus':'Paused'}:nextAction(day,date,now);
  const running=!!active,task=pick?.task;
  const rest=today&&(now.h>=23&&now.mi>=30||now.h<6);
  const wrap=today&&now.h>=22&&!rest;
  if((rest||wrap)&&!running) {
    title=rest?'Close the computer and go tomorrow. ':day.tomorrow[0]?.text||'Leave a starting point for tomorrow';
    kicker=icon('moon',16)+(rest?'23:30 Rest':'I’m finishing tonight')+dot+`Tomorrow ${day.tomorrow.length}  entries`;
    tools=action('evening','hand',day.tomorrow.length?'View Handover':'For tomorrow','btn black')+action('toReview','note','Review day','minor');
  }else if(task) {
    key=task.id;
    const reason=today?pick.reason:day.pin===task.id?'The day main line':date<now.ymd?'Not completed at the same date':'Plan for the day';
    title=task.time?timeLabel(task):task.text;
    kicker=icon('flag',16)+(running?pick.reason:reason)+(task.time&&!isFloating(task)?dot+esc(task.time):'')+dot+esc(pick.mod)+(task.dur?dot+esc(task.dur):'');
    const minutes=Math.min(180,Math.max(1,durationMinutes(task.dur)||15));
    const start=running?action('focusOpen','timer','View Focus','btn black'):
      action('focus','start',`Focus<span class="clock">${clockText(minutes*60)}</span>`,'btn black',`data-id="${esc(task.id)}"`);
    tools=(today?start:'')+action('locate','external','View task','minor',`data-id="${esc(task.id)}"`);
  }else{
    const caught=stats.waiting>0,complete=!!total,history=!today;
    title=caught?'Catch the last plan':complete?'The operation is complete. ':history?'I haven’t had a day yet':'Today, do what?';
    kicker=icon(complete?'done':'flag',16)+(history?'Current day record':caught?'Pending '+stats.waiting+'  entries':complete?'Done today':'Top priority');
    tools=caught?action('handoff','hand','Get it','btn black'):complete?action('evening','hand','Set the next day','btn black')+action('week','chart','Look closer 7 days','minor'):action('first','plus','Write down the first step','btn black')+action('quickSchedule','calendar','Schedule','minor');
  }
  return {body:datePicker+heading(title,kicker,tools),progress,steps,caption,done,total,key};
}
export const counter=({done,total,caption})=>`<span>${caption}</span><span class="value"><b data-number>${done}</b>${total===null?'':`<small>/ ${total}</small>`}</span>`;
export function emptyView(title,detail,cta='',className='') {
  return `<div class="empty ${className}"><div class="blank" aria-hidden="true"><span></span><span>${icon('check',21)}</span></div><h3>${esc(title)}</h3>${detail?`<p>${esc(detail)}</p>`:''}${cta}</div>`;
}

const colors={'Tasks':'ivory','Client work':'butter','Tomorrow':'ivory','Reflections':'rose','Goals':'blue','Ideas':'butter','Lessons':'mint'};
const glyph={'Tasks':'note','Client work':'work','Tomorrow':'calendar','Reflections':'feather','Goals':'map','Ideas':'light','Lessons':'vault'};
const noteTools=(a,pinnable,day)=>`<div class="note-tools">
  ${pinnable?button('pin',day.pin===a.id?'Unpin':'Set as Main Line','pin',`data-id="${a.id}" aria-pressed="${day.pin===a.id}"`,16):''}
  ${iBtn('more','More Operations','more',a.id,18)}</div>`;
export function paper(a,mod,day,active=false){
  const canFinish=['Goals','Tasks','Client work'].includes(mod);
  const pinnable=canFinish&&mod!=='Goals';
  const vault=['Ideas','Lessons'].includes(mod);
  const info=mod==='Reflections'?a.time:vault?(a.ymd||a.date):((a.time?a.time+' · ':'')+(a.dur||'30min'));
  const attr=`data-id="${esc(a.id)}"`;
  return `<article data-key="${esc(a.id)}" class="sheet ${colors[mod]} ${canFinish?'can-tear':''} ${active?'active-note':''}" ${attr}>
    <div class="seam" aria-hidden="true"></div>
    <div class="paper-top">
      <button class="category" ${attr} data-act="move" aria-label="Move to another plate, current${esc(mod)}" title="Paste to other plates">${icon(glyph[mod],15)}${mod}${icon('down',12)}</button>
      ${noteTools(a,pinnable,day)}
    </div>
    <div class="paper-body">
      ${canFinish?`<button type="button" class="box-check" aria-label="Done ${esc(a.text)}" data-act="done" ${attr}>${icon('check',14)}</button>`:''}
      <p class="note-text">${esc(a.text)}</p>
    </div>
    <div class="paper-foot">
      <span class="note-info">${icon(vault?'calendar':'clock',14)}${esc(info)}</span>
      ${vault?action('copy','plus','Bringing to today','paper-link',attr):canFinish?`<span class="pull-hint" aria-hidden="true">Mark complete</span>`:iBtn('edit','Edit','pen',a.id,15)}
    </div>
    ${canFinish?`<span class="curl" aria-hidden="true" title="Drag to the left to rip it off"><span></span></span>`:''}
  </article>`;
}
function completedRow(a,slot){
  const result=a.result?`<p class="result">${esc(a.result)}</p>`:'';
  const attr=`data-id="${esc(a.id)}"`;
  return `<div class="finished" data-id="${esc(a.id)}" data-key="${esc(a.id)}-done">
    ${icon('done',17)}<div class="finish-label"><s>${a.time&&!isFloating(a)?esc(a.time)+' ':''}${esc(a.time?timeLabel(a):a.text)}</s>${result}
    ${['act','sched'].includes(slot)&&isBusiness(a)?action('result','pen',a.result?'Revision of results':'Results-based','paper-link',attr):''}</div>
    ${action('undo','undo','Paste','link',attr)}
  </div>`;
}
export function finished(items,area,ui) {
  if(!items.length)return '';
  const show=ui.open.has(area);
  return `<div class="completed" data-key="done-${esc(area)}">
    <button class="completed-toggle" data-act="openDone" data-list="${esc(area)}" aria-expanded="${show}">
      ${icon('done',17)}Done <span class="digits">${items.length}</span>${icon('down',15)}
    </button>
    ${show?`<div class="fold-body">${items.map(x=>completedRow(x,area)).join('')}</div>`:''}
  </div>`;
}
export function dayBodyView(day,ui){
  if(ui.tab==='hand'){
    const left=day.yesterday.filter(y=>!y.taken);
    return `<div class="hand-col">
      <h3>The last plan<span>${left.length} To be completed</span></h3>
      ${left.map(y=>`<div data-id="${esc(y.id)}" data-key="${esc(y.id)}" class="handoff sheet butter"><div class="seam"></div>
        <div class="take-text"><strong>${esc(y.text)}</strong>
        <span class="note-info">${y.fromDate?esc(y.fromDate.slice(5))+' Stay · ':''}${y.time?esc(y.time)+' · ':''}${esc(y.dur)}</span></div>
        ${action('take','hand','Catch','btn black',`data-id="${esc(y.id)}"`)}
      </div>`).join('')||`<p class="soft-line">${day.yesterday.length?'The handover’s all in. ':'There’s no waiting plan. '}</p>`}
      <div class="row"><h3>For the next day<span>${dateText(shiftDate(ui.date,1))}</span></h3>${action('plan','plus','Add a plan','minor')}</div>
      <div class="paper-grid">${day.tomorrow.map(x=>paper(x,'Tomorrow',day)).join('')||emptyView('Leave a message for tomorrow','Write the clock, and then we’ll be on the schedule. ',action('plan','plus','Post it tomorrow','btn'))}</div>
    </div>`;
  }
  if(ui.tab==='refl')return `<div class="paper-grid">${day.reflections.map(a=>paper(a,'Reflections',day)).join('')||
    emptyView('Where’s it stuck today?','What do you want to do next time?',action('reflection','pen','Remember to reflect','btn'))}</div>${day.reflections.length?action('reflection','plus','Write one more','minor extra'):''}`;
  const items=day.actions.filter(a=>!a.done).sort((a,b)=>(b.id===day.pin)-(a.id===day.pin)||(b.mod==='Client work')-(a.mod==='Client work'));
  const done=day.actions.filter(a=>a.done);
  const unclaimed=day.yesterday.some(x=>!x.taken);
  const blank=items.length?'':done.length?emptyView('All tasks complete.','Record the outcome below.',action('first','plus','One more','btn')):
    unclaimed?emptyView('The last plan was here','When you catch it, you’ll be back on schedule or schedule. ',action('handoff','hand','View Handover','btn')):
    emptyView('Give me a little result first','You can send a sample, confirm a quote, or make a call for next communication. ',action('quickWork','work','15 Minute delivery','btn'));
  return {cards:items.map(a=>({key:a.id,html:paper(a,a.mod,day,a.id===day.pin)})),empty:blank,footer:finished(done,'act',ui)};
}
export function agendaView(day,ui,now){
  const today=ui.date===now.ymd,t=minutes(now.hm);
  const list=orderedSchedule(day),active=list.filter(a=>!a.done),done=list.filter(a=>a.done&&!a.curfew);
  const count=active.filter(a=>!a.curfew).length;
  const near=today&&active.filter(a=>!a.curfew&&!isFloating(a)&&minutes(a.time)<=t&&t<minutes(a.time)+(durationMinutes(a.dur)||30)).at(-1);
  const next=today&&!near&&active.find(a=>!a.curfew&&!isFloating(a)&&minutes(a.time)>t);
  return `<div class="row agenda-head"><h2>${icon('calendar',19)}${today?'Schedule':dateText(ui.date).split(' ')[0]+'Schedule'}<span class="bubble">${count}</span></h2>${button('quickSchedule','Add Schedule','plus','',19)}</div>
    <div id="schedList">
    ${count||done.length?'':`<p class="soft-line">I haven’t scheduled yet. ${action('quickSchedule','','Add a schedule','link')}</p>`}
    ${active.map(a=>{
      const running=near===a,soon=next===a;
      const time=isFloating(a)?'Anytime':a.time;
      const past=today&&!a.curfew&&!isFloating(a)&&minutes(a.time)<t&&!running;
      const id=esc(a.id),attr=`data-id="${id}"`;
      const detail=running?'In progress':soon?'Up next':past?'Past':'';
      return `<div data-key="${id}" ${attr} class="sched-row ${a.curfew?'curfew':''} ${running?'now':''} ${soon?'soon':''}">
        <time>${esc(time)}</time>
        <span class="rail-node" aria-hidden="true"></span>
        <div class="schedule-label">
          ${a.curfew?`<span>${icon('moon',14)}${esc(a.text)}</span>`:`<button ${attr} data-act="done" title="Click Finish Schedule" aria-label="Done ${esc(a.text)}">${day.pin===a.id?icon('pin',13):''}${esc(timeLabel(a))}</button>
          <div class="sched-meta">${isBusiness(a)?'<b class="biz-tag">Client work</b>':''}${a.dur?esc(a.dur):''}${detail?`<span>${detail}</span>`:''}</div>`}
        </div>
        ${a.curfew?'':iBtn('more','Scheduling Operations','more',id,17)}
      </div>`;
    }).join('')}</div>${finished(done,'sched',ui)}`;
}

const reviewCards=[['gptStrict','GPT','Direct'],['gptGentle','GPT','Supportive'],['geminiStrict','Gemini','Direct'],['geminiGentle','Gemini','Supportive']];
export const sourceName=s=>({codex:'Codex',gemini:'Gemini CLI','local-fallback':'Local Summary',pending:'To be generated'})[s]||'Saved';
const roleNames=['Progress','Encouragement','Synchronising folder','End of story'];
export function reviewView(day,ui,{auto,localOnly},now){
  const review=day.reviews||{},ready=review.status==='generated',busy=ui.reviewing===ui.date;
  const today=ui.date===now.ymd;
  const title=today?'Daily review':'Daily review';
  const detail=busy?'I’m working on the day record…':ready?`${esc(review.updatedAt)} Updated${review.stale?' · Changed since then':''}`:today&&auto?'When the service is opened, Beijing time 22:00 Auto Generate':'Your review will appear here.';
  const controls=`<div class="inline rev-controls">
    ${ready?button('fan',ui.spread?'Conclude comments':'Expand Comment',ui.spread?'up':'down'):''}
    <button class="btn" data-act="review" ${ui.reviewing?'disabled':''}>${icon(busy?'clock':'spark',16)}${busy?'Collating…':ready?'Refresh review':'Review day'}</button>
    </div>`;
  const head=`<div class="rev-title"><h2>${title}</h2><span>${detail}</span></div>${controls}`;
  if(!ready)return {head,body:busy?'<div class="writing" role="status">You can keep the hand-signed table on the disk. </div>':''};
  const body=`<div class="review-cards ${ui.spread?'spread':'stacked'}">
    ${reviewCards.map(([key,model,tone],i)=>{
      const record=review[key]||{},local=record.source==='local-fallback';
      return `<button class="review paper-${i}" data-act="readReview" data-review="${key}" aria-label="Reading${local?'Local':model}${tone}Commentary" data-key="rev-${key}">
       <span class="row"><strong>${local?'Local · '+roleNames[i]:model}</strong><i>${tone}</i></span>
       <span class="rev-text">${esc(record.text||'Nothing yet')}</span>
       <span class="rev-by">${sourceName(record.source)}${icon('external',14)}</span>
      </button>`;
    }).join('')}</div>`;
  return {head,body};
}
export function towerView(state,ui){
  const current=currentFloor(state);
  const size=state.floors.length;
  const head=`<h2>The Tower of Gold<span class="kicker">${size?current?'Climbing '+(state.floors.indexOf(current)+1)+'F':'All clears':'Start from one step'}</span></h2>
   ${action('newFloor','plus','Add milestone','btn')}`;
  if(!size)return {head,body:emptyView('We’ll have to target a small target','Build the floor and tear it down. One step, the mountain road will move forward a little bit. ',action('newFloor','plus','Create the first layer','btn gold'))};
  const body=state.floors.map((floor,i)=>{
    const n=floor.subs.length,done=floor.subs.filter(x=>x.done),left=floor.subs.filter(x=>!x.done);
    const id=esc(floor.id),status=isFloorDone(floor)?'cleared':floor===current?'current':'later';
    const open=ui.expanded.has(floor.id);
    return `<section class="floor ${status} ${open?'expanded':''}" data-floor="${id}" data-key="floor-${id}">
       <div class="floor-header">
       <button class="floor-toggle" data-act="toggleFloor" data-id="${id}" aria-expanded="${open}">
        <b class="floor-code">${i+1}F</b>
        <span class="floor-name"><strong>${esc(floor.name)}</strong>
        <small>${esc([floor.era,floor.why].filter(Boolean).join(' · '))}</small></span>
        <span class="floor-state">
          <span class="floor-status">${{cleared:'Customs cleared',current:'Climbing',later:'Next stage'}[status]}</span>
          <span class="mini-progress"><i style="transform:scaleX(${n?done.length/n:0})"></i></span><span class="digits">${done.length}/${n}</span>
        </span>
        ${icon('down',17)}
       </button>
       ${iBtn('more','Floor operations','more',id,18)}
       </div>
       ${open?`<div class="floor-room" data-room="${id}">
          ${left.length?`<div class="paper-grid">${left.map(a=>paper(a,'Goals',null)).join('')}</div>`:''}
          ${finished(done,'floor-'+id,ui)}
          <form class="step-add" data-floor-add="${id}" autocomplete="off">
            ${icon('plus',17)}<input name="step" placeholder="Here ${i+1}F A little step" aria-label="Here ${i+1}F A little step" maxlength="12000" required>
            <input class="step-duration" name="dur" aria-label="A little step" value="Multiple days" maxlength="40">
            <button type="submit" class="btn">Put it on</button>
          </form>
       </div>`:''}
    </section>`;
  }).reverse().join('');
  return {head,body};
}
export function vaultView(state,ui){
  const filters=['All','Ideas','Lessons'];
  const match=a=>!ui.vaultQ||a.text.toLocaleLowerCase().includes(ui.vaultQ.toLocaleLowerCase().trim());
  const all=state.vault.filter(match);
  const items=all.filter(a=>ui.filter==='All'||a.mod===ui.filter);
  const head=`<span class="nav-line"></span>${filters.map(t=>tab(t,t,t==='All'?all.length:all.filter(a=>a.mod===t).length,ui.filter,'filter')).join('')}`;
  const body={cards:items.map(v=>({key:v.id,html:paper(v,v.mod,null)})),empty:items.length?'':emptyView(ui.vaultQ?'Can not get folder: %s: %d':'Put the idea of a living worth staying here',ui.vaultQ?'Try a different word. ':'The idea is to bring back today’s operation whenever you want. The originals are in the box. ')};
  return {head,body};
}
export function weekView(state,ui){
  const week=weekReport(state,ui.date),max=Math.max(...week.daily.map(d=>d.total),1);
  return `<p class="hint">${week.from} – ${week.until} · By date of Beijing to which the sign is attached</p>
   <div class="week-summary"><span>Completion<b>${week.done} / ${week.total}</b></span><span>Client work<b>${week.businessDone} / ${week.business}</b></span><span>Number of days completed<b>${week.activeDays} days</b></span></div>
   <div class="week-bars">
    ${week.daily.map(d=>`<button data-act="weekDay" type="button" data-date="${d.date}" title="${d.date} Done ${d.done} / ${d.total}, Of which industry ${d.businessDone}">
      <span>${d.done}</span>
      <div class="bar"><i style="height:${d.total/max*100}%"></i><b style="height:${d.done/max*100}%"></b></div>
      <small>${d.date.slice(5).replace('-','/')}</small>
    </button>`).join('')}
   </div>
   <div class="legend"><span>Done</span><span>To be done</span>Select a date to look back for the check-in</div>
   <p class="hint summary-note">The schedule with the logo is also included in the industry, and every single thing is counted. </p>
   <h3 class="dialog-sub">Business signing completed</h3>
   ${week.deliveries.length?week.deliveries.slice().reverse().map(d=>`<button data-act="weekItem" data-date="${d.date}" data-id="${esc(d.id)}" type="button" class="week-result"><time>${d.date.slice(5)}</time><span>${esc(d.text)}${d.result?`<small>${esc(d.result)}</small>`:''}</span>${icon('external',14)}</button>`).join(''):'<p class="hint">The seven days before the mark is finished, the business will sign. </p>'}
   ${week.carry.length?`<h3 class="dialog-sub">We can follow that day</h3>${week.carry.map(d=>`<button data-act="weekItem" data-date="${ui.date}" data-id="${esc(d.id)}" type="button" class="week-result">${icon('work',16)}<span>${esc(d.text)}</span>${icon('external',14)}</button>`).join('')}`:''}`;
}
