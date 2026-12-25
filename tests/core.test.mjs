import test from 'node:test';
import assert from 'node:assert/strict';
import {checkDate,shiftDate,getBeijingNow,resolveInput,parseTime,parseDuration,durationMinutes,isFloating,timeLabel,
  inferModule,createDefaultState,viewDay,workItems,dayStats,nextAction,weekReport,currentFloor,isFloorDone} from '../public/core.mjs';
import {plan,inverse,applyChanges,findById,searchState,Conflict} from '../public/changes.mjs';

const dt=getBeijingNow(new Date('2026-12-16T06:00:00Z')),date=dt.ymd,tomorrow=shiftDate(date,1);
function book(){
  let state=createDefaultState(dt);
  return {
    get state(){return state},get today(){return viewDay(state,date)},
    execute(type,args){
      const p=plan(state,{type,date,...args},dt);
      if(p.changes.length)state=applyChanges(state,p.changes);
      return p;
    },
    add(text,options={}){return this.execute('add',{text,...options})},
    reverse(cmd){state=applyChanges(state,inverse(cmd.changes))},
    item(id,d=date){return findById(state,d,id).item}
  };
}
test('Beijing date boundaries, leap days and invalid dates',()=>{
  assert.deepEqual([dt.ymd,dt.hm],['2026-12-16','14:00']);
  assert.equal(getBeijingNow(new Date('2026-12-31T16:00:00Z')).ymd,'2027-01-01');
  assert.equal(getBeijingNow(new Date('2026-12-31T16:00:00Z')).hm,'00:00');
  assert.equal(shiftDate('2024-03-01',-1),'2024-02-29');
  for(const s of ['2026-02-29','12-13','2026-13-32','2026-12-00'])assert.throws(()=>checkDate(s));
});
test('Parse AM, PM, 24-hour clocks and day boundaries',()=>{
 for(const [text,time] of Object.entries({
 '3:30 PM client review':'15:30','Tomorrow 9:15 AM quote':'09:15','2:45pm meeting':'14:45',
 'tomorrow 9:05 pm':'21:05','1 PM check out':'13:00','15:30 meeting':'15:30','12:30 am':'00:30',
 '9:16 AM arrival':'09:16','12 AM':'00:00','7 pm':'19:00','23:59 reminder':'23:59',
 'Crop the intro to 9:16 and reshoot at 3 PM':'15:00','Render a 16:9 poster, send at 17:30':'17:30'
 }))assert.equal(parseTime(text),time,text)
 for(const text of ['25:00','12:60','3:90 PM','25 PM'])assert.throws(()=>parseTime(text),text)
})
test('Ignore aspect ratios, footage timestamps and quantities',()=>{
 for(const t of ['Make a 9:16 video','Export 16:9','3 notes','Draft an idea','3 changes','Watch less video','List 3 points','timecode 00:19','practice 3h','1.5h','footage 00:12:05'])assert.equal(parseTime(t),'',t)
})
test('Duration parsing, defaults and explicit categories',()=>{
 for(const [v,t,m] of [['45 minutes','45min',45],['half an hour','30min',30],['1.5h','1.5h',90],['1 hour 30 minutes','1h30min',90],['2h15min','2h15min',135],['60 min','60min',60]]){
  assert.equal(parseDuration('Prepare list '+v),t);assert.equal(durationMinutes(t),m)
 }
 assert.equal(resolveInput({text:'New task'}).dur,'30min')
 assert.equal(resolveInput({text:'Deliver in 15min',dur:'45min'}).dur,'45min')
 assert.equal(resolveInput({text:'Preview tomorrow',mod:'Tasks'}).mod,'Tasks')
 assert.throws(()=>resolveInput({text:'Idea',mod:'Tasks',time:'09:30'}))
 assert.throws(()=>resolveInput({text:' '}))
})
test('All eight categories, including ideas and reflections that mention a time',()=>{
 for(const [text,mod] of Object.entries({'Clean desk':'Tasks','Send a client preview':'Client work','3 PM review':'Schedule','Tomorrow 9 AM invoice':'Tomorrow','Reflection: too much video at 4 PM':'Reflections','Goal: portfolio':'Goals','Idea: water transition tomorrow':'Ideas','Note: get client approval':'Lessons'})){
  assert.equal(inferModule(text),mod);assert.equal(resolveInput({text}).text,text)
 }
})
test('Floating tasks, real 23:59 starts and clock updates',()=>{
 const b=book(),a=b.add('Track progress',{mod:'Schedule'}),c=b.add('23:59 record results')
 assert.ok(isFloating(b.item(a.id)));assert.ok(!isFloating(b.item(c.id)))
 const task=b.add('3:30 PM client review')
 assert.equal(timeLabel(b.item(task.id)),'client review')
 b.execute('edit',{id:task.id,time:'16:30'});assert.equal(b.item(task.id).text,'16:30 client review')
 b.execute('edit',{id:task.id,time:''});assert.equal(b.item(task.id).text,'client review')
 assert.ok(isFloating(b.item(task.id)))
 const mid=b.add('Meet the editor at 3 PM')
 b.execute('edit',{id:mid.id,time:'16:00'});assert.equal(b.item(mid.id).text,'Meet the editor at 3 PM')
})

test('Pinned tasks and active events take priority, rest is excluded',()=>{
  const b=book();
  assert.equal(nextAction(b.today,date,dt),null);assert.equal(dayStats(b.today).total,0);
  const a=b.add('Walk outside'),job=b.add('Deliver template'),soon=b.add('14:15 Meeting'),due=b.add('13:45 Check copy');
  const next=()=>nextAction(b.today,date,dt).id;
  assert.equal(next(),due.id);
  b.execute('pin',{id:a.id});assert.equal(next(),a.id);
  b.execute('unpin',{id:a.id});b.execute('done',{id:due.id});assert.equal(next(),soon.id);
  b.execute('done',{id:soon.id});assert.equal(next(),job.id);
  b.execute('done',{id:job.id});assert.equal(next(),a.id);assert.equal(dayStats(b.today).total,4);
});
test('Undo restores pinned tasks after completion, moves and deletion',()=>{
  for(const type of ['done','move','remove']){
    const b=book();b.add('A');const a=b.add('Intermediate matters',{pin:true});b.add('B');
    const old=structuredClone(b.today);
    const cmd=b.execute(type,{id:a.id,mod:'Tomorrow'});
    assert.ok(!b.today.pin);b.reverse(cmd);
    assert.deepEqual(b.today,old);
  }
});
test('Unrelated changes merge while stale edits cannot overwrite the same item',()=>{
  const b=book(),a=b.add('First task');
  const x=plan(b.state,{type:'edit',id:a.id,date,text:'New edition'},dt);
  const y=plan(b.state,{type:'edit',id:a.id,date,text:'& Send Changes'},dt);
  b.add('Second task');
  const s=applyChanges(b.state,x.changes),snapshot=JSON.stringify(s);
  assert.throws(()=>applyChanges(s,y.changes),Conflict);
  assert.equal(JSON.stringify(s),snapshot);
  assert.equal(workItems(viewDay(s,date)).length,2);
});
test('Handoffs can be revised, accepted once and undone',()=>{
  const b=book();b.add('Next day in line',{date:tomorrow});
  const a=b.add('Tomorrow 9:30 AM confirm quote');
  const first=viewDay(b.state,tomorrow).yesterday[0];assert.equal(first.origin,a.id);
  b.execute('edit',{id:a.id,time:'10:15'});
  const row=viewDay(b.state,tomorrow).yesterday[0];
  assert.equal(row.id,first.id);assert.equal(row.time,'10:15');
  const saved=b.execute('take',{date:tomorrow,id:row.id});
  assert.equal(b.item(saved.id,tomorrow).time,'10:15');
  assert.equal(viewDay(b.state,tomorrow).yesterday.length,1);
  assert.throws(()=>b.execute('take',{date:tomorrow,id:row.id}));
  b.reverse(saved);assert.equal(viewDay(b.state,tomorrow).yesterday[0].taken,false);
  b.execute('remove',{id:a.id});assert.equal(viewDay(b.state,tomorrow).yesterday.length,0);
});
test('Reading a future date leaves saved state intact',()=>{
  const b=book();b.add('Tomorrow confirm quote');
  const before=JSON.stringify(b.state);
  assert.equal(viewDay(b.state,shiftDate(date,4)).yesterday.length,1);
  weekReport(b.state,shiftDate(date,4));
  assert.equal(JSON.stringify(b.state),before);
});
test('Weekly totals count each delivery once and undo includes its follow-up',()=>{
  const b=book(),job=b.add('3 PM client review');
  const save=b.execute('done',{id:job.id,result:'Issued 1 and pending confirmation',followUp:'Tomorrow 9:15 AM request feedback'});
  assert.equal(b.today.tomorrow.length,1);
  assert.equal(save.followUp.time,'09:15');
  const week=weekReport(b.state,date);
  assert.deepEqual([week.done,week.total,week.businessDone,week.business,week.activeDays],[1,1,1,1,1]);
  assert.equal(week.deliveries[0].result,'Issued 1 and pending confirmation');
  assert.throws(()=>b.execute('edit',{id:job.id,followUp:'Tomorrow 9:15 AM request feedback'}));
  b.reverse(save);assert.equal(b.today.tomorrow.length,0);assert.equal(b.item(job.id).done,false);
});
test('An explicit category overrides keyword matching',()=>{
  const b=book(),q=b.add('15:30 Run',{business:'yes'});
  assert.equal(dayStats(b.today).business,1);
  b.execute('edit',{id:q.id,business:'auto'});
  assert.equal(dayStats(b.today).business,0);
  b.add('8 AM client breakfast',{business:'no'});
  assert.equal(dayStats(b.today).business,0);
});
test('Milestones, library copies and undo retain their sources',()=>{
  const b=book(),f=b.execute('floor',{text:'Collection of works'}),step=b.add('Make the first edition',{mod:'Goals',floor:f.id});
  assert.equal(currentFloor(b.state).id,f.id);
  b.execute('done',{id:step.id});assert.ok(isFloorDone(b.state.floors[0]));assert.equal(currentFloor(b.state),undefined);
  b.execute('undo',{id:step.id});assert.equal(currentFloor(b.state).id,f.id);
  const v=b.add('Ideas Use an iris transition'),a=b.execute('copy',{id:v.id});
  assert.notEqual(a.id,v.id);assert.equal(b.state.vault.length,1);
  assert.equal(searchState(b.state,'iris transition',date).length,2);
});
test('Invalid batch edits roll back together',()=>{
  const b=book(),valid=plan(b.state,{type:'add',text:'Morning',date},dt),bad=structuredClone(valid.changes[0]);
  bad.id='unmatched';bad.after.time='60:00';
  const snapshot=JSON.stringify(b.state);
  assert.throws(()=>applyChanges(b.state,[...valid.changes,bad]));
  assert.equal(JSON.stringify(b.state),snapshot);
});
