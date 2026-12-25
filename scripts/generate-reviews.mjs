import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { CREED_TEXT, ensureDay, getBeijingNow, loadState, transaction } from './store.mjs';

import {checkDate,viewDay,dayStats,currentFloor,nextAction,orderedSchedule,workItems,isBusiness,isFloating} from '../public/core.mjs';

export function extractJsonObject(raw) {
  if (!raw) return null;
  const cleaned = raw.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    const obj = JSON.parse(cleaned.slice(start, end + 1));
    if (typeof obj.strict === 'string' && typeof obj.gentle === 'string' && obj.strict.trim() && obj.gentle.trim() && obj.strict.length < 3000 && obj.gentle.length < 3000) {
      return { strict: obj.strict.trim(), gentle: obj.gentle.trim() };
    }
  } catch {}
  return null;
}

function reviewContext(state,ymd){
  const {reviews,...day}=viewDay(state,ymd)
  return JSON.stringify([day,state.floors])
}

function localNotes(state,ymd){
  const day=viewDay(state,ymd),s=dayStats(day);
  const completed=workItems(day).filter(a=>a.done&&isBusiness(a));
  const first=nextAction(day,ymd)?.task;
  const step=currentFloor(state)?.subs.find(x=>!x.done);
  const excerpt=text=>text.length>50?text.slice(0,49)+'…':text;
  const lead=first||day.tomorrow[0]||step;
  const action=lead?'Spend 15 minutes on “'+excerpt(lead.text)+'” and save a result you can check.':'Pick a task you can start in 15 minutes.'
  const plan=day.tomorrow.length?'Tomorrow, start with “'+excerpt(day.tomorrow[0].text)+'”.':'Write down the first thing to check tomorrow.'
  const tangible=completed.find(x=>x.result)||completed.at(-1)
  return [
    {strict:'Tasks completed: '+s.done+'/'+s.total+'. Client work: '+s.businessDone+'/'+s.business+'. '+action,
     gentle:(tangible?'Today’s result: “'+excerpt(tangible.result||tangible.text)+'”. ':'')+plan},
    {strict:(s.waiting?'Handoffs awaiting review: '+s.waiting+'. ':'Reflections: '+s.reflections+'. Plans for tomorrow: '+s.tomorrow+'. ')+(step?'Next milestone: '+excerpt(step.text):plan),
     gentle:(day.reflections[0]?'Remember: '+excerpt(day.reflections[0].text)+'. ':'')+'Save your progress before you finish for the day.'}
  ].map(x=>({...x,source:'local-fallback'}));
}
export const hasEntries=day=>day.actions.length||day.schedule.some(s=>!s.curfew)||day.reflections.length||day.tomorrow.length||day.yesterday.some(s=>s.taken);
export async function generateReviews(targetYmd,{automatic=false}={}) {
  const ymd=checkDate(targetYmd||getBeijingNow().ymd);
  const state=loadState();ensureDay(state,ymd);
  const before=state.days[ymd].reviews;
  const [gpt,gem]=localNotes(state,ymd);
  const {info}=transaction((current,now)=>{
    ensureDay(current,ymd);
    const day=current.days[ymd];
    const signature=r=>JSON.stringify({...r,stale:undefined});
    if(signature(before)!==signature(day.reviews)){
      if(automatic)return {skip:true,info:day.reviews};
      throw Error('Another updated disk has been saved and does not overwrite it');
    }
    const changed=reviewContext(state,ymd)!==reviewContext(current,ymd);
    const reviews={
      status:'generated',updatedAt:now.md+' '+now.hm,mode:'local',
      stale:changed,forDate:ymd,
      gptStrict:{text:gpt.strict,source:gpt.source},gptGentle:{text:gpt.gentle,source:gpt.source},
      geminiStrict:{text:gem.strict,source:gem.source},geminiGentle:{text:gem.gentle,source:gem.source}
    };
    day.reviews=reviews;
    return {info:reviews};
  });
  return {ymd,reviews:info};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href) {
  const args=process.argv.slice(2);
  generateReviews(args.find(x=>!x.startsWith('--')),{local:args.includes('--local')})
    .then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e.message);process.exitCode=1;});
}
