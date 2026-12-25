import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {getBeijingNow,viewDay,ensureDay,createDefaultState,workItems,orderedSchedule,isFloating,checkDate} from '../public/core.mjs';
import {applyChanges,plan,Conflict} from '../public/changes.mjs';
export {getBeijingNow,ensureDay,createDefaultState,inferModule,pendingReviews} from '../public/core.mjs';

export const ROOT_DIR=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export const DATA_DIR=path.resolve(process.env.GP_DATA_DIR||path.join(ROOT_DIR,'data'));
export const STATE_FILE=path.join(DATA_DIR,'state.json');
export const SUMMARY_FILE=path.join(DATA_DIR,'summary.md');
const LOCK=path.join(DATA_DIR,'.gp-write.lock');
export const CREED_TEXT = 'I’ll check the results every day. I’ll leave you one step tomorrow. ';


function validState(state){
  if(!state||!state.days||Array.isArray(state.days)||typeof state.days!=='object'||!Array.isArray(state.floors)||!Array.isArray(state.vault)||!state.summit)throw Error('Data is wrongly structured and the original file is retained');
  for (const [date,d] of Object.entries(state.days)){
    checkDate(date);
    for(const key of ['actions','schedule','yesterday','tomorrow','reflections'])if(!Array.isArray(d[key]))throw Error(date+' Missing '+key+', Please check the original file');
  }
  for(const f of state.floors)if(!Array.isArray(f.subs))throw Error('The floor format is wrong and the original file is not overwritten');
  return state;
}
export function loadState(now=getBeijingNow()) {
  if(!fs.existsSync(STATE_FILE))return createDefaultState(now);
  const state=validState(JSON.parse(fs.readFileSync(STATE_FILE,'utf8').replace(/^\uFEFF/,'')));
  state.meta??={version:1,uid:400,updatedAt:now.iso};
  state.meta.revision??=0;
  state.meta.uid??=400;
  // Rollover is materialized on a real write, never by visiting an empty date.
  ensureDay(state,now.ymd);
  state.meta.lastRolloverDate=now.ymd;
  return state;
}
function atomicFile(target,data){
  const staging=target+'.'+randomUUID()+'.tmp';
  try{
    fs.writeFileSync(staging,data,{encoding:'utf8',flag:'wx',flush:true});
    fs.renameSync(staging,target);
  }finally{try{fs.unlinkSync(staging);}catch{}}
}
function withWriteLock(fn){
  fs.mkdirSync(DATA_DIR,{recursive:true});
  const until=Date.now()+4000, sleepBuffer=new Int32Array(new SharedArrayBuffer(4));
  let fd;
  while(fd===undefined){
    try{fd=fs.openSync(LOCK,'wx');}
    catch(e){
      if(e.code!=='EEXIST')throw e;
      try{
        const stat=fs.statSync(LOCK);
        if(Date.now()-stat.mtimeMs>12000){
          const pid=Number(fs.readFileSync(LOCK,'utf8'));
          let alive=Number.isInteger(pid)&&pid>0;
          if(alive)try{process.kill(pid,0);}catch(e){if(e.code==='ESRCH')alive=false;}
          if(!alive && fs.statSync(LOCK).ino===stat.ino){fs.unlinkSync(LOCK);continue;}
        }
      }catch(e){if(e.code==='ENOENT')continue;}
      if(Date.now()>=until)throw Error('Other windows are being saved. Please try again later');
      Atomics.wait(sleepBuffer,0,0,18);
    }
  }
  try{fs.writeFileSync(fd,String(process.pid));return fn();}
  finally{fs.closeSync(fd);fs.unlinkSync(LOCK);}
}
function persist(state,now,prevRevision){
  validState(state);
  ensureDay(state,now.ymd);
  state.meta={...state.meta,version:1,lastRolloverDate:now.ymd,updatedAt:now.iso,revision:prevRevision+1};
  const summary=buildSummaryMarkdown(state,now.ymd);
  atomicFile(STATE_FILE,JSON.stringify(state,null,2));
  try{atomicFile(SUMMARY_FILE,summary);}catch(e){console.warn('Main records saved, quick viewing failed',e.message);}
  return state;
}
// Keep the lock only for the read/modify/replace operation. No network under the lock.
export function transaction(fn){
  return withWriteLock(()=>{
    const now=getBeijingNow(), current=loadState(now), rev=current.meta.revision;
    const update=fn(current,now);
    if(!update||typeof update.then==='function')throw Error('Invalid Synchronization');
    if(update.skip)return {state:current,info:update.info};
    const next=update.state||current;
    return {state:persist(next,now,rev),info:update.info};
  });
}
export function commitChanges(changes,token){
  if(typeof token!=='string'||!/^[a-z0-9_-]{10,80}$/i.test(token))throw Error('Invalid sync token');
  return transaction(current=>{
    const seen=current.meta.applied||[];
    if(seen.includes(token))return {skip:true,info:{duplicate:true}};
    const state=applyChanges(current,changes);
    state.meta.applied=[...seen.slice(-159),token];
    return {state};
  });
}
export function executeCommand(cmd){
  return transaction((current,now)=>{
    const {changes,...info}=plan(current,cmd,now);
    return changes.length?{state:applyChanges(current,changes),info}:{skip:true,info};
  });
}
export function saveState(state){
  return transaction(current=>{
    if(!Number.isSafeInteger(state?.meta?.revision)||state.meta.revision!==current.meta.revision||state.meta.updatedAt!==current.meta.updatedAt)
      throw new Conflict('The record has a new version. Please refresh and try again');
    return {state};
  }).state;
}
export function captureItem(state,{text,mod,dur,ymd,time}){
  const {changes,...info}=plan(state,{type:'add',text,mod,dur,date:ymd,time});
  Object.assign(state,applyChanges(state,changes));
  return {...info,ymd:info.date};
}

export function buildSummaryMarkdown(state, ymd = getBeijingNow().ymd) {
  const day = viewDay(state,ymd);
  const floors = state.floors || [];
  const activeIdx = floors.findIndex(f => !f.subs?.length || !f.subs.every(s => s.done));
  const curFloor = activeIdx >= 0 ? `${activeIdx + 1}F · ${floors[activeIdx].name}` : floors.length ? 'Top' : 'Unbuilt towers';
  const totalSubs = floors.reduce((n, f) => n + (f.subs?.length || 0), 0);
  const doneSubs = floors.reduce((n, f) => n + (f.subs?.filter(s => s.done).length || 0), 0);

  const fmtList = (arr, fn) => (arr && arr.length ? arr.map(fn).join('\n') : '-  (Empty)');
  const rev = day.reviews || {};

  return [
    `# Golden Path · Local state review Beijing time ${ymd})`,
    `Update Time: ${state.meta?.updatedAt || ''} | Current tower: ${curFloor} (${doneSubs}/${totalSubs} Step)`,
    '',
    `Top priority ${workItems(day).find(x=>x.id===day.pin)?.text||'Unspecified'}`,
    `## Schedule`,
    fmtList(orderedSchedule(day), s => `- [${s.done ? 'x' : ' '}] ${isFloating(s)?'Anytime':s.time} ${s.text}${s.dur ? ` (${s.dur})` : ''}${s.result?' · Result '+s.result:''}`),
    '',
    `## Every day & Client work`,
    fmtList(day.actions, a => `- [${a.done ? 'x' : ' '}] #${a.mod} ${a.text} (${a.dur})${a.result?` · Result ${a.result}`:''}`),
    '',
    `## Handoffs & Tomorrow`,
    fmtList(day.yesterday, y => `- [Last night->Today ${y.taken ? 'Received' : 'Pending'}] ${y.time?y.time+' ':''}${y.text} (${y.dur})`),
    fmtList(day.tomorrow, t => `- [Write it to tomorrow] ${t.time?t.time+' ':''}${t.text} (${t.dur})`),
    '',
    `## Today’s reflection`,
    fmtList(day.reflections, r => `- ${r.time} ${r.text}`),
    '',
    `## Evaluation today (${rev.status || 'default'} · ${rev.updatedAt || ''}${rev.stale?' · Changed since then':''})`,
    `- **GPT Strict** (${rev.gptStrict?.source || ''}): ${rev.gptStrict?.text || ''}`,
    `- **GPT Supportive** (${rev.gptGentle?.source || ''}): ${rev.gptGentle?.text || ''}`,
    `- **Gemini Strict** (${rev.geminiStrict?.source || ''}): ${rev.geminiStrict?.text || ''}`,
    `- **Gemini Supportive** (${rev.geminiGentle?.source || ''}): ${rev.geminiGentle?.text || ''}`,
    '',
    `## Roadmap · The Tower of Gold`,
    `Goal: ${state.summit?.name || ''} (${state.summit?.era || ''})`,
    ...floors.map((f, idx) => {
      const done = (f.subs || []).filter(x => x.done).length;
      const tot = (f.subs || []).length;
      return `### ${idx + 1}F ${f.name} [${f.era}] (${done}/${tot})\n${fmtList(f.subs, s => `- [${s.done ? 'x' : ' '}] ${s.text} (${s.dur})`)}`;
    }),
    '',
    `## Library`,
    fmtList(state.vault, v => `- #${v.mod} (${v.date}) ${v.text}`),
    '',
  ].join('\n');
}
