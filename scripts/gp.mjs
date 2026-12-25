import {loadState,transaction} from './store.mjs';
import {generateReviews} from './generate-reviews.mjs';
import {entries, plan, applyChanges, searchState, planBatch} from '../public/changes.mjs';
import {dayStats, checkDate, getBeijingNow, nextAction, viewDay, currentFloor, isFloating, modules, weekReport,isBusiness} from '../public/core.mjs';

const [cmd='status',...args]=process.argv.slice(2);
const flags={}, words=[];
const switches=['json','pin','done','local','show','dry-run'];
const names=['text','date','time','dur','mod','id','floor','result','era','why','business','follow-up'];
const usage=`Golden Path · Beijing Time
  status | next | list [--mod Category] | week | find Keywords
  add "Stories" [--mod Category] [--dur 30min] [--time 15:30] [--pin]
  add "What’s done" --done [--result Result] [--follow-up "I’ll get back to you at 10:00 tomorrow morning"]
  batch "First thing" "Second thing" [--dry-run] [--date YYYY-MM-DD]
  done KEYWORD_OR_ID [--result "What’s done"] [--follow-up "Confirm the feedback at 10:00 tomorrow morning"] | undo ID
  edit ID [--text "Stories"] [--time HH:MM] [--dur Duration] [--result Result]
  For scheduled items, use --business yes|no|auto to classify client work.\n  pin ID | unpin ID | take ID | move ID --mod Category | copy ID [--mod Category]
  tower | floor "Name" [--era Period] [--why Objective] | summit "Name"
  add "Next" --mod Goals [--floor MilestoneID]
  review --show (read saved review) | review --local (generate locally)
  Use --date YYYY-MM-DD for Beijing time and --json for structured output.
  Preview changes with --dry-run. Place text beginning with a dash after --.
  ${modules.join(' / ')}`;
function parse(){
  for(let i=0;i<args.length;i++){
    const a=args[i];
    if(a==='--'){words.push(...args.slice(i+1));break;}
    if(!a.startsWith('--')){words.push(a);continue;}
    const key=a.slice(2);
    if(switches.includes(key)){flags[key]=true;continue;}
    if(!names.includes(key))throw Error('Unknown parameter '+a);
    if(i+1>=args.length||args[i+1].startsWith('--'))throw Error('Parameters require content '+a);
    flags[key]=args[++i];
  }
  if(flags.mod&&flags.mod!=='auto'&&!modules.includes(flags.mod)&&!['Handoffs','Milestone'].includes(flags.mod))throw Error('Can not get folder: %s: %Service');
}
const format=r=>`${r.id}  ${r.done?'✓':r.taken?'Received':'·'} [${r.mod}] ${r.time?r.time+' ':''}${r.text}${r.dur?' · '+r.dur:''}${r.result?' → '+r.result:''}`;
function describe({id,mod,item:a,date,floor}) {
  const global=['Ideas','Lessons','Milestone','Goals'].includes(mod);
  return {id,mod,date:global?(a.ymd||null):date,...(global?{queryDate:date,recordedDate:a.ymd||a.date}:{}),text:a.text??a.name,...(a.time?{time:isFloating(a)?'Anytime':a.time}:{}),dur:a.dur,done:a.done,taken:a.taken,floor,result:a.result,...(mod==='Schedule'?{business:isBusiness(a)}:{})};
}
function choose(state,date,q){
  const records=entries(state,date);
  const id=flags.id||q;
  let row=records.find(e=>e.id===id);
  if(cmd==='take')row=records.find(e=>e.slot==='yesterday'&&(e.id===id||e.item.origin===id));
  if(row)return row;
  if(flags.id||!['done','undo','take','pin','unpin'].includes(cmd))throw Error('Here you go list or find We got a match ID Then we’ll operate');
  if(!q)throw Error('Please give me a hand-off ID or keywords');
  const candidates=records.filter(e=>{
    if(cmd==='take')return e.slot==='yesterday'&&!e.item.taken;
    if(cmd==='unpin')return e.id===viewDay(state,date).pin;
    if(!['actions','schedule','steps'].includes(e.slot))return false;
    if(cmd==='pin'&&e.slot==='steps')return false;
    return Boolean(e.item.done)===(cmd==='undo');
  });
  const short=s=>s.toLocaleLowerCase().replaceAll(/\s/g,'');
  let hits=candidates.filter(e=>short(e.item.text).includes(short(q)));
  const exact=hits.filter(e=>short(e.item.text)===short(q));
  if(exact.length)hits=exact;
  if(hits.length===1)return hits[0];
  if(!hits.length)throw Error('I’m not sure I can get a proper signature');
  const err=Error('Matches multiple, not changed. Please specify ID\n'+hits.map(e=>format(describe(e))).join('\n'));
  err.matches=hits.map(describe);
  throw err;
}
function print(data,plain){console.log(flags.json||!plain?JSON.stringify(data,null,2):plain);}
function mutation(state,date,query,now){
  const type=cmd;
  let parameters={type,date};
  const allowed={
    add:['mod','text','time','dur','floor','pin','business','done','result','follow-up'],floor:['text','era','why'],summit:['text','era','why'],
    edit:['text','time','dur','result','era','why','business','follow-up'],done:['result','follow-up'],undo:[],pin:[],unpin:[],take:[],move:['mod','floor'],copy:['mod','dur','floor']
  };
  if(!Object.hasOwn(allowed,type))throw Error('Unknown command, please help View Usage');
  for(const key in flags){
    if(allowed[type].includes(key))parameters[key==='follow-up'?'followUp':key]=flags[key];
    else if(!['json','date','id','dry-run'].includes(key))throw Error(type+' Not supported --'+key);
  }
  if(['add','floor','summit'].includes(type)){
    if(flags.id)throw Error('Not required when adding ID');
    parameters.text=flags.text||query;
  } else {
    const item=choose(state,date,query);
    parameters.id=item.id;
    if(type==='edit'){
      if(['era','why'].some(k=>k in flags)&&item.slot!=='floors')throw Error('Time or target only applies to floors');
      if('dur' in flags&&!['actions','schedule','tomorrow','steps'].includes(item.slot))throw Error('Unexpected duration of the classification');
    }
  }
  if(flags.floor&&flags.mod!=='Goals')throw Error('--floor and --mod Goals Together');
  const {changes,...info}=plan(state,parameters,now);
  if(!changes.length)return {skip:true,info:{...info,changed:false}};
  return {state:applyChanges(state,changes),info:{...info,changed:true}};
}
async function main(){
  parse();
  if(['help','--help','-h'].includes(cmd)){console.log(usage);return;}
  const now=getBeijingNow(),date=checkDate(flags.date||now.ymd),q=words.join(' ').trim();
  if(['status','next','list','find','week','tower'].includes(cmd)||cmd==='review'&&flags.show){
    const state=loadState(now),day=viewDay(state,date);
    if(cmd==='review')return print({date,reviews:day.reviews});
    const active=nextAction(day,date,now);
    if(cmd==='next'){
      const pick=active?{id:active.id,mod:active.mod,reason:active.reason,text:active.task.text,dur:active.task.dur,time:active.task.time?isFloating(active.task)?'Anytime':active.task.time:undefined}:null;
      const left=day.yesterday.filter(x=>!x.taken);
      const floor=currentFloor(state);
      const small=floor?.subs.find(s=>!s.done);
      const suggestedStep=!pick&&!left.length&&small?{id:small.id,text:small.text,dur:small.dur,floor:floor.id,name:floor.name}:null;
      const evening=date===now.ymd?(now.h<6||now.h*60+now.mi>=1410?'rest':now.h>=22?'wrap':'work'):'other';
      return print({date,next:pick,pendingHandoffs:left,suggestedStep,phase:evening,firstPlan:day.tomorrow[0]||null},pick?pick.reason+' · '+format(pick):left.length?'Pending '+left.map(r=>r.id+' '+r.text).join(', '):suggestedStep?'I can do it“'+floor.name+'”Start · '+small.text:'Not yet. Write down a little thing for today. ');
    }
    if(cmd==='week'){
      const report=weekReport(state,date);
      return print(report,[`${report.from} to ${date} · Last 7 days`,`Done ${report.done}/${report.total} tasks, client work ${report.businessDone}/${report.business} tasks, active days: ${report.activeDays}`,...report.deliveries.map(x=>x.date+' · '+x.text+(x.result?' → '+x.result:''))].join('\n'));
    }
    if(cmd==='tower'){
      const {floors,summit}=state;
      const curr=currentFloor(state);
      return print({summit,floors,active:curr?.id},['Goal · '+summit.name,...floors.flatMap((f,i)=>[`${f===curr?'→':' '} ${i+1}F  ${f.name}  ${f.id}`,...f.subs.map(s=>'   '+(s.done?'✓':'·')+' '+s.text+' '+s.id)])].join('\n'));
    }
    if(cmd==='find'&&!q)throw Error('Please enter the search word');
    const items=(cmd==='find'?searchState(state,q,date):entries(state,date,cmd==='list')).filter(e=>!flags.mod||e.mod===flags.mod).map(describe);
    if(cmd==='status'){
      const stats=dayStats(day);
      const open=items.filter(x=>!x.done&&['Tasks','Client work','Schedule'].includes(x.mod));
      const plans=items.filter(x=>x.mod==='Tomorrow'), inbox=items.filter(x=>x.mod==='Handoffs'&&!x.taken);
      const summary={date,beijing:now.hm,...stats,pin:day.pin||null,next:active?.id||null,open,plans,inbox,review:day.reviews?.status||'pending'};
      return print(summary,[`Beijing ${date} · Right now ${now.hm}`,`Action ${stats.actionsDone}/${stats.actions}｜Client work ${stats.businessDone}/${stats.business}｜Schedule ${stats.scheduleDone}/${stats.schedule}｜Pending ${stats.waiting}｜Tomorrow ${stats.tomorrow}｜Reflection ${stats.reflections}`,...open.map(r=>(r.id===active?.id?'→ ':'  ')+format(r)),...inbox.map(r=>'Pending  '+format(r)),...plans.map(r=>'Tomorrow  '+format(r))].join('\n'));
    }
    return print(items,items.map(r=>(cmd==='find'?(r.date||r.recordedDate||'Long-term')+'  ':'')+format(r)).join('\n')||'No match');
  }
  if(cmd==='review'){
    if(flags['dry-run']||q||Object.keys(flags).some(k=>!['date','local','json'].includes(k)))throw Error('Read-only review --show, Generate review or review --local');
    return print(await generateReviews(date,{local:flags.local}));
  }
  const dry=flags['dry-run'];
  if(cmd==='batch'){
    if(Object.keys(flags).some(k=>!['json','date','dry-run','mod','dur'].includes(k)))throw Error('Bulk records only support --date, --mod, --dur, --json and --dry-run');
    const inputs=words.flatMap(s=>s.split(/\r?\n/)).map(text=>({text,mod:flags.mod,dur:flags.dur}));
    const capture=(s,n)=>{
      const target=flags.date||n.ymd;
      const {state,items}=planBatch(s,inputs,target,n);
      return {state,info:{date:target,count:items.length,items,dryRun:!!dry}};
    };
    const {info}=dry?capture(loadState(now),now):transaction(capture);
    return print(info,[(dry?'Preview':'Added')+' '+info.date+' · '+info.count+' Chang',...info.items.map(format)].join('\n'));
  }
  const {info}=dry?mutation(loadState(now),date,q,now):transaction((s,n)=>mutation(s,flags.date||n.ymd,q,n));
  const labels={add:flags.done?'Recorded completed':'Added',edit:'Modified',move:'Altered',done:'Done',undo:'Paste',take:'Catched',copy:'Copyed',pin:'Set as Main Line',unpin:'Main Line Undoed',summit:'Mountaintop set',floor:'Added floor'};
  return print({...info,dryRun:!!dry},(dry?'Preview':info.changed?labels[cmd]:'No change')+' '+info.date+' '+format(info)+(info.followUp?'\nTomorrow '+info.followUp.id+' '+info.followUp.text:''));
}
main().catch(e=>{
  if(args.includes('--json'))console.error(JSON.stringify({error:e.message,matches:e.matches}));
  else console.error(e.message);
  process.exitCode=e.matches?2:1;
});
