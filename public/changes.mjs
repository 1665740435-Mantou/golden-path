import {checkDate,getBeijingNow,validTime,viewDay,ensureDay,resolveInput,currentFloor,moduleOf,isFloating,inferModule,isBusiness,retime} from './core.mjs';

const daySlots=['actions','schedule','tomorrow','reflections','yesterday'];
const newId=()=> 'n'+crypto.randomUUID().replaceAll('-','').slice(0,16);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export class Conflict extends Error {
  constructor(message){super(message);this.name='Conflict';this.status=409;}
}
export function entries(state,date,global=true) {
  const day=viewDay(state,date), list=[];
  const add=(slot,arr,floor)=>arr.forEach((item,index)=>{
    if(item.curfew)return;
    list.push({slot,date,...(floor?{floor}:{}),item,index,id:item.id,mod:moduleOf(slot,item)});
  });
  for(const s of daySlots)add(s,day[s]);
  if(global){
    add('vault',state.vault);
    add('floors',state.floors);
    for(const f of state.floors)add('steps',f.subs,f.id);
  }
  return list;
}
export function findById(state,date,id) {
  const row=entries(state,date).find(e=>e.id===id);
  if(!row)throw new Conflict('Sign moved or deleted, please refresh and try again');
  return row;
}
export function searchState(state,query,date) {
  const normalize=s=>String(s??'').normalize('NFKC').toLocaleLowerCase('en-US');
  const terms=normalize(query).trim().split(/\s+/);
  const dates=[...new Set([date,...Object.keys(state.days).sort().reverse()])];
  const matches=[];
  for(const [idx,d] of dates.entries()){
    for(const e of entries(state,d,idx===0)){
      const a=e.item;
      if(e.slot==='yesterday'&&a.taken)continue;
      const storedDate=daySlots.includes(e.slot)?d:(a.ymd||a.date);
      const label=normalize([a.text,a.name,a.why,a.result,a.time,a.dur,e.mod,a.id,storedDate].filter(Boolean).join(' '));
      if(terms.every(t=>label.includes(t)))matches.push(e);
    }
  }
  return matches;
}
const change=(e,after)=>({
  slot:e.slot,date:e.date,id:e.id,...(e.floor?{floor:e.floor}:{}),
  before:e.item??null,after,index:e.index??-1
});
export function inverse(changes) {
  return changes.slice().reverse().map(c=>({...c,before:c.after,after:c.before}));
}
export function plan(state,cmd,now=getBeijingNow()) {
  const date=checkDate(cmd.date||now.ymd),day=viewDay(state,date),type=cmd.type;
  const out=[],add=(slot,item,index=-1,floor)=>out.push(change({slot,date,id:item.id,index,floor},item));
  const pin=id=>{if ((day.pin||'')!==id)out.push({slot:'pin',date,before:day.pin||'',after:id});};
  let id=cmd.id||newId(), mod='',time,dur,text;
  const setText=value=>{
    const t=String(value||'').trim();
    if(!t)throw Error('Please fill in the contents');
    return t;
  };
  function businessChoice(value){
    if(value==='yes'||value===true)return {business:true};
    if(value==='no'||value===false)return {business:false};
    if(value===undefined||value==='auto'||value==='')return {};
    throw Error('Business Marker Optional yes, no or auto');
  }
  function insert(fields){
    const values=resolveInput(fields);
    ({mod,time,dur,text}=values);
    const item={id,text,dur};
    if(fields.business!==undefined&&mod!=='Schedule')throw Error('Only scheduled tasks accept a client work flag');
    switch(mod){
      case 'Tasks':case 'Client work':add('actions',{...item,mod,done:false});break;
      case 'Schedule':add('schedule',{...item,time:time||'23:59',floating:!time,...businessChoice(fields.business),done:false});break;
      case 'Tomorrow':add('tomorrow',{...item,...(time?{time}:{}),...(fields.returnMod?{returnMod:fields.returnMod}:{})});break;
      case 'Reflections':add('reflections',{id,text,time:now.hm},0);break;
      case 'Goals':{
        let floor=cmd.floor?state.floors.find(f=>f.id===cmd.floor):currentFloor(state);
        if(!floor&&cmd.floor)throw Error('No floors found. Check the floor ID');
        if(!floor){
          floor={id:newId(),name:state.floors.length?'Next stage':'First level · Goals',era:'Recent',why:'',subs:[]};
          add('floors',floor);
        }
        add('steps',{...item,done:false},-1,floor.id);break;
      }
      case 'Ideas':case 'Lessons':add('vault',{id,text,mod,date:date.slice(5),ymd:date},0);break;
    }
  }
  if(type==='add'){
    insert(cmd);
    if(cmd.done){
      if(cmd.pin)throw Error('No main line is required for completed I-Signatures');
      const c=out.at(-1);
      if(!['actions','schedule'].includes(c.slot))throw Error('Just write down the follow-up information --follow-up Medium');
      c.after.done=true;
      if(cmd.result!==undefined)c.after.result=String(cmd.result).trim();
    }else if(cmd.result!==undefined||cmd.followUp!==undefined)throw Error('Record results or follow up when adding, please mark them at the same time --done');
  }
  else if(type==='summit'){
    id='summit';mod='Goal';text=setText(cmd.text);
    out.push({slot:'summit',date,before:state.summit,after:{...state.summit,name:text,era:cmd.era??state.summit.era,why:cmd.why??state.summit.why}});
  } else if(type==='floor'){
    mod='Milestone';text=setText(cmd.text);add('floors',{id,name:text,era:cmd.era||'Recent',why:cmd.why||'',subs:[]});
  } else {
    const row=findById(state,date,id),a=row.item;
    const isTask=['actions','schedule'].includes(row.slot);
    mod=row.mod;text=a.text??a.name;time=a.time;dur=a.dur;
    const replace=after=>out.push(change(row,after));
    const unpin=()=>{if(day.pin===id)pin('')};
    switch(type){
      case 'pin':
        if(!isTask||a.done)throw Error('We can only set the unfinished agenda or action as the main line');
        pin(id);break;
      case 'unpin':
        if(day.pin===id)pin('');
        else throw Error('This one’s not on top');
        break;
      case 'done':case 'undo':{
        if(!isTask && row.slot!=='steps')throw Error('This entry cannot be marked complete');
        const done=type==='done';
        if(Boolean(a.done)===done)throw Error(done?'This one is done':'This one’s not finished yet');
        const next={...a,done};
        if(row.slot==='steps'){if(done){next.date=now.md;next.doneDate=now.ymd;}else{delete next.date;delete next.doneDate;}}
        if(cmd.result!==undefined)next.result=String(cmd.result).trim();
        replace(next);unpin();break;
      }
      case 'edit':{
        const next={...a};
        if(cmd.text!==undefined){text=setText(cmd.text); next[row.slot==='floors'?'name':'text']=text;}
        if(cmd.dur!==undefined&&['actions','schedule','steps','tomorrow'].includes(row.slot)){dur=setText(cmd.dur);next.dur=dur;}
        if(cmd.time!==undefined){
          if(row.slot!=='schedule'&&row.slot!=='tomorrow')throw Error('Only the schedule and tomorrow plan can be modified');
          if(cmd.time&&!validTime(cmd.time))throw Error('Time is available HH:MM Format');
          time=cmd.time;
          if(next.text===a.text)text=next.text=retime(a,time);
          if(row.slot==='schedule'){next.time=time||'23:59';next.floating=!time;}
          else if(time)next.time=time;else delete next.time;
        }
        if(cmd.business!==undefined){
          if(row.slot!=='schedule')throw Error('Only scheduled tasks accept a client work flag');
          delete next.business;
          Object.assign(next,businessChoice(cmd.business));
        }
        if(row.slot==='floors')for(const key of ['era','why'])if(cmd[key]!==undefined)next[key]=cmd[key];
        if(cmd.result!==undefined){
          if(!isTask && row.slot!=='steps')throw Error('This is a small record of the results for the operation, the schedule or the tower');
          next.result=String(cmd.result).trim();
        }
        replace(next);break;
      }
      case 'remove':
        if(row.slot==='yesterday')throw Error('Please change the transfer from the original tomorrow');
        replace(null);unpin();break;
      case 'take':{
        if(row.slot!=='yesterday'||a.taken)throw Error('This transfer has been captured or moved');
        id=newId();replace({...a,taken:true,connectedId:id});
        const what=a.text.replace(/^(?:Tomorrow|Tomorrow)[, ,: :\s]*/,'').replace(/^Tomorrow morning/,'Morning').replace(/^Tomorrow evening/,'Evening')||a.text;
        const destination=a.time?'Schedule':a.returnMod|| (['Client work','Schedule'].includes(inferModule(what))?inferModule(what):'Tasks');
        insert({text:what,mod:destination,dur:a.dur,time:a.time,...(destination==='Schedule'&&a.returnMod==='Client work'?{business:true}:{})});break;
      }
      case 'move':{
        if(['floors','yesterday'].includes(row.slot)||a.done)throw Error('Reopen this item before moving it');
        if(!cmd.mod||cmd.mod==='auto'||cmd.mod===mod)throw Error('Select another plate');
        replace(null);
        const time=['schedule','tomorrow'].includes(row.slot)&&!isFloating(a)?a.time:undefined;
        insert({mod:cmd.mod,text:a.text,dur:a.dur,time:['Schedule','Tomorrow'].includes(cmd.mod)?time:undefined,
          ...(cmd.mod==='Schedule'&&isBusiness(a)?{business:true}:{}),
          returnMod:cmd.mod==='Tomorrow'&&isTask?(isBusiness(a)?'Client work':row.mod):undefined});
        if(a.result)out.at(-1).after.result=a.result;
        if(!['Tasks','Client work','Schedule'].includes(cmd.mod))unpin();
        break;
      }
      case 'copy':{
        id=newId();
        insert({text:a.text??a.name,dur:cmd.dur||a.dur,mod:cmd.mod||'Tasks'});
        break;
      }
      default:throw Error('Unknown Operation');
    }
  }
  if(type==='add'&&cmd.pin){
    if(!['Tasks','Client work','Schedule'].includes(mod))throw Error('We can only set the agenda or action as the main line');
    pin(id);
  }
  let followUp;
  if(cmd.followUp?.trim()){
    const record=out.find(c=>c.id===id)?.after;
    if(!['edit','done','add'].includes(type)||!record?.done||!['actions','schedule'].includes(out[0]?.slot))throw Error('Please add follow-up to completed actions or calendars');
    const next=resolveInput({text:cmd.followUp,mod:'Tomorrow'});
    if(day.tomorrow.some(p=>p.text===next.text&&(p.time||'')===next.time))throw Error('The same follow-up is in the tomorrow plan. Please check or clear the follow-up section');
    followUp={id:newId(),fromWork:id,text:next.text,dur:next.dur,...(next.time?{time:next.time}:{}),...(isBusiness(record)?{returnMod:'Client work'}:{})};
    add('tomorrow',followUp);
  }
  const final=out.findLast(c=>c.id===id&&c.after)?.after;
  return {changes:structuredClone(out.filter(c=>!same(c.before,c.after))),id,mod,text,date,time,dur,...(followUp?{followUp}:{}),
    ...(final&&['Client work','Schedule','Tasks'].includes(mod)?{business:isBusiness(final),done:!!final.done,result:final.result}:{})};
}

function checkString(value,max=12000,optional=false) {
  if(optional&&value===undefined)return;
  if(typeof value!=='string'||value.length>max||(!optional&&!value.trim())) throw Error('Content is empty or longer than allowed');
}
function checkId(value){
  if(typeof value!=='string'||!/^[a-zA-Z0-9_-]{1,160}$/.test(value))throw Error('Task description ID Invalid');
}
export function checkRecord(item,slot) {
  if(!item||typeof item!=='object'||Array.isArray(item))throw Error('Spacing format is invalid');
  if(slot!=='summit')checkId(item.id);
  checkString(['floors','summit'].includes(slot)?item.name:item.text);
  for(const name of ['era','why','result','date','ymd'])checkString(item[name],12000,true);
  checkString(item.dur,40,true);
  if(item.time!==undefined&&!validTime(item.time))throw Error('Schedule time invalid');
  if(slot==='schedule'&&!validTime(item.time))throw Error('Short of Schedule Time');
  if(item.business!==undefined&&typeof item.business!=='boolean')throw Error('Business tag invalid');
  if(item.done!==undefined&&typeof item.done!=='boolean')throw Error('Completion status invalid');
  if(item.curfew)throw Error('The system maintains the alarm');
  if(slot==='actions'&&!['Client work','Tasks'].includes(item.mod))throw Error('Action class invalid');
  if(slot==='vault'&&!['Ideas','Lessons'].includes(item.mod))throw Error('The folder class is invalid');
  if(slot==='floors'){
    if(!Array.isArray(item.subs))throw Error('Lack of small steps on floor');
    item.subs.forEach(x=>checkRecord(x,'steps'));
  }
}
export function planBatch(base,inputs,date,now=getBeijingNow()){
  if(!Array.isArray(inputs)||!inputs.length||inputs.length>80)throw Error('One time 1 to 80 Bar, please record in batches');
  const state=structuredClone(base),changes=[],items=[];
  for(const [index,input] of inputs.entries()){
    try{
      const {changes:part,...info}=plan(state,{...input,type:'add',date},now);
      applyInto(state,part);
      items.push(info);changes.push(...part);
    }catch(error){throw Error('Article '+(index+1)+' The bars were not sorted. The whole batch was not written. '+error.message);}
  }
  return {state,changes,items};
}
export function applyChanges(base,changes) {
  // Never mutate the caller's cached state or pending inverse, even on failure.
  return applyInto(structuredClone(base),changes);
}
function applyInto(state,changes) {
  if(!Array.isArray(changes)||!changes.length||changes.length>500) throw Error('Lack of change or excessive number of changes');
  const dates=new Set(),touched=new Set(),pins=new Set();
  for (const c of changes){
    const {slot,before,after,date,id}=c;
    checkDate(date);
    if(![...daySlots,'steps','vault','floors','summit','pin'].includes(slot))throw Error('Clock Invalid');
    if(daySlots.includes(slot)||slot==='pin'){
      if(!dates.has(date))ensureDay(state,date);
      dates.add(date);
      touched.add(date);
    }
    const conflict=()=>{throw new Conflict('This record has been changed elsewhere. Please check and then operate')};
    if(slot==='pin'||slot==='summit'){
      const obj=slot==='pin'?state.days[date]:state;
      if(!same(obj[slot]||'',before))conflict();
      if(slot==='pin'){
        // A single undo may first re-pin an item and then restore it.
        // Check the reference only once the transaction is complete.
        pins.add(date);
        if(after!=='')checkId(after);
      }else checkRecord(after,slot);
      if(slot==='pin'&&!after)delete obj.pin;else obj[slot]=structuredClone(after);
      continue;
    }
    checkId(id);
    const list=slot==='steps'?state.floors.find(f=>f.id===c.floor)?.subs:
      daySlots.includes(slot)?state.days[date][slot]:state[slot];
    if(!Array.isArray(list))conflict();
    const idx=list.findIndex(x=>x.id===id), prev=idx>=0?list[idx]:null;
    if(prev?.curfew)throw Error('No modification for an e-mail reminder');
    if(!same(prev,before))conflict();
    if(after===null){
      if(idx<0)conflict();
      list.splice(idx,1);
    } else {
      if(after?.id!==id)throw Error('Signing number is inconsistent');
      checkRecord(after,slot);
      if(idx>=0)list[idx]=structuredClone(after);
      else {
        if(!Number.isInteger(c.index))throw Error('Location invalid');
        const position=c.index<0?list.length:Math.min(c.index,list.length);
        list.splice(position,0,structuredClone(after));
      }
    }
  }
  const towerChanged=changes.some(c=>['floors','steps'].includes(c.slot));
  if(towerChanged){
    for(const c of changes){
      const review=state.days[c.date]?.reviews;
      if(review?.status==='generated')review.stale=true;
    }
  }
  for(const date of dates){
    const day=state.days[date];
    const all=new Set();
    for(const slot of daySlots)for(const r of day[slot]){
      if(all.has(r.id))throw new Conflict('Check-ins with same numbering');
      all.add(r.id);
    }
    if(day.pin&&![...day.actions,...day.schedule].some(a=>!a.done&&!a.curfew&&a.id===day.pin)){
      if(pins.has(date))throw new Conflict('The note to the top is finished or does not exist');
      delete day.pin;
    }
    if(touched.has(date)&&day.reviews?.status==='generated')day.reviews.stale=true;
  }
  return state;
}
