// Shared by the desktop, gp.mjs and the local server. Only the server/CLI write files.
export const modules = ['Tasks','Client work','Schedule','Tomorrow','Reflections','Goals','Ideas','Lessons'];
export const pad = n => String(n).padStart(2, '0');
const bjClock = new Intl.DateTimeFormat('en-CA', {
  timeZone:'Asia/Shanghai', year:'numeric', month:'2-digit', day:'2-digit',
  hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23'
});
export function getBeijingNow(date = new Date()) {
  const parts = Object.fromEntries(bjClock.formatToParts(date).map(p=>[p.type,p.value]));
  const {year:y,month:mo,day:d,minute,second}=parts;
  const h=Number(parts.hour)%24, ymd=`${y}-${mo}-${d}`, hm=`${pad(h)}:${minute}`;
  return {y,mo,d,h,mi:+minute,s:+second,ymd,hm,md:ymd.slice(5),iso:`${ymd}T${hm}:${second}+08:00`};
}
export function checkDate(ymd) {
  const dt=new Date(ymd+'T00:00:00Z');
  if (typeof ymd!=='string'||!/^\d{4}-\d\d-\d\d$/.test(ymd)||!Number.isFinite(+dt)||dt.toISOString().slice(0,10)!==ymd)
    throw new Error('Please use a valid date, e.g 2026-12-18');
  return ymd;
}
export function shiftDate(ymd,delta) {
  const d=new Date(checkDate(ymd)+'T00:00:00Z');
  d.setUTCDate(d.getUTCDate()+delta);
  return d.toISOString().slice(0,10);
}
export const minutes = time => (+time.slice(0,2))*60+Number(time.slice(-2));
export const validTime = t=>typeof t==='string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t);
export function isFloating(item) {
  return item.floating ?? (item.time==='23:59' && !/23[:: ]59|23Points59/.test(item.text));
}
// Keep production timecodes and aspect ratios out of the calendar.
const ratios=new Set(['9:16','16:9','4:3','3:4','1:1','4:5','5:4','21:9','2:1','3:2','2:3'])
function matchedTime(text){
 const s=String(text).normalize('NFKC')
 for(const m of s.matchAll(/(?<![\d.:])(\d{1,2})(?::(\d{1,2})(?![\d:]))?(?:\s*([ap])\.?m\.?(?!\w))?(?![\d:])/gi)){
   const [,hour,min,period]=m
   if(!min&&!period)continue
   const prefix=s.slice(0,m.index)
   if(!period&&(/(?:timecode|timestamp|footage|replay|clip at)\s*:?\s*$/i.test(prefix)||ratios.has(m[0])&&/video|screen|render|ratio|crop|edit|format|export|portrait|landscape|poster|cover|frame|vertical/i.test(s)&&!/\bat\s*$/i.test(prefix)))continue
   let h=Number(hour),mi=Number(min||0)
   if(mi>59||h>23||period&&(h<1||h>12))throw Error('Enter a valid time, such as 15:30 or 3:30 PM.')
   if(period)h=h%12+(period.toLowerCase()==='p'?12:0)
   return {time:pad(h)+':'+pad(mi),start:m.index,end:m.index+m[0].length}
 }
}
export const parseTime=text=>matchedTime(text)?.time||''
export function timeLabel(item){
 if(!item.time||isFloating(item))return item.text
 let clock
 try{clock=matchedTime(item.text)}catch{return item.text}
 if(!clock||clock.time!==item.time||!/^(today)?\s*$/i.test(item.text.slice(0,clock.start)))return item.text
 return item.text.slice(clock.end).replace(/^[,:\s]+/,'')||item.text
}
export function retime(item,next){
 if(!item.time||isFloating(item)||item.time===next)return item.text
 let clock
 try{clock=matchedTime(item.text)}catch{return item.text}
 if(!clock||clock.time!==item.time)return item.text
 const before=item.text.slice(0,clock.start),after=item.text.slice(clock.end)
 if(!/^(today|tomorrow)?\s*$/i.test(before)||/^\s*(-|to\b)/i.test(after))return item.text
 return [before.trim(),next,after.replace(/^[,:\s]+/,'')].filter(Boolean).join(' ')||item.text
}
export function parseDuration(text){
 const s=String(text).trim()
 if(/\bhalf an? hour$/i.test(s))return '30min'
 const m=/(?:^|\s|\()(\d+(?:\.\d+)?)\s*(h(?:ours?|rs?)?|m(?:in(?:ute)?s?)?|days?)(?:\s*(\d+)\s*m(?:in(?:ute)?s?)?)?\)?$/i.exec(s)
 if(!m)return ''
 return m[1]+({h:'h',m:'min',d:' days'})[m[2][0].toLowerCase()]+(m[3]?m[3]+'min':'')
}
export function durationMinutes(value){
 const s=String(value||'').trim()
 if(/^\d+(\.\d+)?$/.test(s))return Math.round(Number(s))
 const days=/^(\d+(?:\.\d+)?)\s*days?$/i.exec(s)
 if(days)return Math.round(Number(days[1])*1440)
 const m=/^(?:(\d+(?:\.\d+)?)h)?(?:(\d+(?:\.\d+)?)min)?$/i.exec(parseDuration(s))
 return m?Math.round(Number(m[1]||0)*60+Number(m[2]||0)):0
}
const clientWork=/\b(?:clients?|invoice|contract|deliver\w*|proposal|payment|deposit|commission|quote|sponsor|draft review)\b/i
export function isBusiness(item){
 if(item.mod)return item.mod==='Client work'
 if(!item.time||item.curfew)return false
 return item.business??clientWork.test(item.text)
}
export function inferModule(text){
 const t=String(text||'').trim()
 if(/^(reflection|reflect|review:)|regret|wasted/i.test(t))return 'Reflections'
 if(/^(idea|brainstorm|concept|what if)/i.test(t))return 'Ideas'
 if(/^(note|lesson|learned|insight)/i.test(t))return 'Lessons'
 if(/^(goal|milestone|long.term)/i.test(t))return 'Goals'
 if(/\btomorrow\b/i.test(t))return 'Tomorrow'
 if(parseTime(t)||/\b(morning|afternoon|evening|tonight)\b/i.test(t))return 'Schedule'
 if(clientWork.test(t))return 'Client work'
 if(/\blearn\b/i.test(t))return 'Goals'
 return 'Tasks'
}

export function resolveInput({text,mod,dur,time}) {
  const value=String(text||'').trim();
  if(!value) throw Error('Write down one thing to do');
  if(value.length>12000)throw Error('You’ll get the most single 12000 Words, please separate records');
  const chosen=mod && mod!=='auto'?mod:(time?(/tomorrow/i.test(value)?'Tomorrow':'Schedule'):inferModule(value));
  if(!modules.includes(chosen))throw Error('Unknown category. Choose '+modules.join(', '));
  if(time && !['Schedule','Tomorrow'].includes(chosen))throw Error('Choose Schedule or Tomorrow to specify a time.');
  const when=['Schedule','Tomorrow'].includes(chosen)? (time??parseTime(value)) : '';
  if(when && !validTime(when)) throw Error('Use HH:MM for the start time.');
  const duration=(dur||parseDuration(value)||'30min').trim()||'30min';
  if(duration.length>40)throw Error('Use up to 40 characters for the duration.');
  return {text:value,mod:chosen,dur:duration,time:when};
}

export function pendingReviews(){
  return {status:'pending',updatedAt:'To be generated',
    gptStrict:{text:'',source:'pending'},gptGentle:{text:'',source:'pending'},
    geminiStrict:{text:'',source:'pending'},geminiGentle:{text:'',source:'pending'}};
}
function freshDay(date) {
  return {schedule:[{id:'curfew_'+date,time:'23:30',text:'Wrap up for the night',dur:'',done:false,curfew:true}],
    actions:[],yesterday:[],tomorrow:[],reflections:[],reviews:pendingReviews()};
}
export function createDefaultState(now=getBeijingNow()) {
  return {meta:{version:1,uid:100,revision:0,updatedAt:now.iso,lastRolloverDate:now.ymd},
    summit:{name:'Write down your top targets',era:'Custom',why:'Edit icon custom on the right of the point'},
    floors:[],vault:[],days:{[now.ymd]:freshDay(now.ymd)}};
}
// Viewing a date must not allocate an empty day or consume a handoff.
export function viewDay(state,date) {
  checkDate(date);
  const day=state.days[date]||freshDay(date);
  // Skip vacant calendar days. If tomorrow was opened before today's plan was
  // complete, its inbox is still derived from the last actual planning day.
  const prev=Object.keys(state.days).filter(d=>d<date).sort().at(-1);
  if(!prev)return day;
  const rows=state.days[prev].tomorrow||[], old=day.yesterday||[];
  const inbox=old.filter(e=>e.taken||!e.origin||e.fromDate!==prev);
  const linked=new Set(inbox.map(e=>e.origin).filter(Boolean));
  const legacy=inbox.filter(e=>!e.origin);
  for (const t of rows){
    if(linked.has(t.id))continue;
    const fallback=legacy.findIndex(e=>e.text===t.text);
    if(fallback>=0){legacy.splice(fallback,1);continue;}
    inbox.push({id:'y_'+date.replaceAll('-','')+'_'+t.id,origin:t.id,fromDate:prev,
      text:t.text,dur:t.dur||'30min',...(t.time?{time:t.time}:{}),...(t.returnMod?{returnMod:t.returnMod}:{}),taken:false});
  }
  return {...day,yesterday:inbox};
}
export function ensureDay(state, date=getBeijingNow().ymd) {
  const created=!state.days[date];
  state.days[date]=viewDay(state,date);
  if (!state.days[date].reviews)state.days[date].reviews=pendingReviews();
  return created;
}
export const isFloorDone=f=>!!f.subs.length&&f.subs.every(a=>a.done);
export const currentFloor=s=>s.floors.find(f=>!isFloorDone(f));
export const orderedSchedule=day=>day.schedule.slice().sort((a,b)=>Number(isFloating(a))-Number(isFloating(b))||a.time.localeCompare(b.time));
export const workItems=day=>[...day.actions,...orderedSchedule(day).filter(x=>!x.curfew)];
export const moduleOf=(slot,item)=>({actions:item.mod,schedule:'Schedule',tomorrow:'Tomorrow',reflections:'Reflections',yesterday:'Handoffs',vault:item.mod,steps:'Goals',floors:'Milestone',summit:'Goal'})[slot];
export function dayStats(day) {
  const schedule=orderedSchedule(day).filter(s=>!s.curfew);
  const done=items=>items.filter(a=>a.done).length;
  const business=[...day.actions,...schedule].filter(isBusiness);
  const act=done(day.actions),sched=done(schedule);
  return {done:act+sched,total:day.actions.length+schedule.length,actions:day.actions.length,actionsDone:act,schedule:schedule.length,scheduleDone:sched,business:business.length,businessDone:done(business),
    waiting:day.yesterday.filter(x=>!x.taken).length,tomorrow:day.tomorrow.length,reflections:day.reflections.length};
}
export function nextAction(day,date,now=getBeijingNow()) {
  const todo=day.actions.filter(a=>!a.done);
  const schedule=orderedSchedule(day).filter(s=>!s.curfew&&!s.done);
  const pin=[...todo,...schedule].find(a=>a.id===day.pin);
  const t=minutes(now.hm),today=date===now.ymd;
  const due=today?schedule.filter(x=>!isFloating(x)&&minutes(x.time)<=t&&t<minutes(x.time)+(durationMinutes(x.dur)||30)).at(-1):null;
  const soon=today?schedule.find(x=>!isFloating(x)&&minutes(x.time)>t&&minutes(x.time)-t<=15):null;
  const biz=todo.find(x=>x.mod==='Client work');
  const task=pin||due||soon||biz||todo[0]||schedule.find(x=>!isFloating(x)&&(!today||minutes(x.time)>=t))||schedule[0];
  if(!task)return null;
  return {id:task.id,task,mod:task.mod||'Schedule',
    reason:pin?'Top priority':due?'Current agenda':soon?'It’s about to start':biz?'Business priorities':task.mod?'Next':'To-dos Programme'};
}
export function weekReport(state,until=getBeijingNow().ymd) {
  const daily=[],deliveries=[],carry=[];
  for(let d=-6;d<=0;d++) {
    const date=shiftDate(until,d),day=viewDay(state,date),stats=dayStats(day);
    daily.push({date,...stats});
    for (const a of workItems(day))if(isBusiness(a)){
      if(a.done)deliveries.push({date,id:a.id,text:a.text,result:a.result||''});
      else if(date===until)carry.push({id:a.id,text:a.text});
    }
  }
  const sum=key=>daily.reduce((n,d)=>n+d[key],0);
  return {from:daily[0].date,until,done:sum('done'),total:sum('total'),businessDone:sum('businessDone'),business:sum('business'),activeDays:daily.filter(d=>d.done>0).length,daily,deliveries,carry};
}
