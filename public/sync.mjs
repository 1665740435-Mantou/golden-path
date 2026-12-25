import {getBeijingNow,createDefaultState} from './core.mjs';
import {applyChanges} from './changes.mjs';
const CACHE='gp.snapshot.2', PREFIX='gp.pending.',OLD='golden_path_v1_offline';
const read=key=>{try{return JSON.parse(localStorage.getItem(key))}catch{return null}};
export const save=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}};
export const getSaved=read;
function pending(){
  try{
    return Object.keys(localStorage).filter(k=>k.startsWith(PREFIX)).map(read)
      .filter(x=>x?.token&&Array.isArray(x.changes))
      .sort((a,b)=>a.order-b.order);
  }catch{return [];}
}
async function call(path,options={},timeout=6000){
  const res=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(timeout),...options});
  if(res.status===304)return null;
  const payload=await res.json();
  if(!res.ok)throw Object.assign(Error(payload.error||'Save Failed'),{status:res.status});
  return {payload,tag:res.headers.get('etag')};
}
const post=(body)=>({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
function forget(token){try{localStorage.removeItem(PREFIX+token)}catch{}}
export class DeskStore {
  base=null;
  state=null;
  queue=[];
  online=false;
  auto=false;
  localOnly=false;
  issue=null;
  conflictToken=null;
  get conflict(){return this.queue.find(q=>q.token===this.conflictToken)}
  request=null;
  etag='';
  epoch=0;
  locked=false;
  constructor(onRefresh,onBadge){
    this.onRefresh=onRefresh;this.onBadge=onBadge;
  }
  badge(){
    const error=this.issue?.message;
    const status=error?'issue':!this.online?'issue':this.queue.length?'wait':'ok';
    const label=error?'To be verified':!this.online?this.queue.length?'Offline to store':'Offline':this.queue.length?'Saving':'Synced';
    this.onBadge({status,label,detail:error||(!this.online?'Could not connect to the server. Please try again':this.queue.length?'Writing to Host':'Synced to local workstation')});
  }
  snapshot(data,etag){
    this.base=data.state;this.etag=etag||'';
    this.today=data.today||getBeijingNow().ymd;
    if('auto' in data)this.auto=data.auto;
    if('localOnly' in data)this.localOnly=data.localOnly;
    this.online=true;
    this.rebuild();
    save(CACHE,{state:this.base,today:this.today});
  }
  rebuild(){
    let view=this.base;
    this.issue=null;this.conflictToken=null;
    this.queue=this.queue.filter(q=>{
      if(!this.base.meta.applied?.includes(q.token))return true;
      forget(q.token);return false;
    });
    for(const entry of this.queue){
      try{view=applyChanges(view,entry.changes);}
      catch(e){this.issue=e;this.conflictToken=entry.token;break;}
    }
    this.state=view;
    this.badge();
  }
  async open(){
    this.queue=pending();
    try{
      const initial=await call('/api/state');
      this.snapshot(initial.payload,initial.tag);
    }catch(e){
      const old=read(CACHE);
      this.base=old?.state||read(OLD)||createDefaultState();
      this.today=getBeijingNow().ymd;
      this.online=false;
      if(!this.base?.days)this.base=createDefaultState();
      this.rebuild();
      if(e.status)this.issue=e;
      this.badge();
    }
    window.addEventListener('online',()=>this.poll(true));
    window.addEventListener('focus',()=>this.poll());
    window.addEventListener('storage',e=>{
      if(e.key?.startsWith(PREFIX)||e.key===CACHE)this.poll();
    });
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)this.poll(true)});
    window.addEventListener('beforeunload',e=>{
      if(this.queue.some(q=>q.unstored)){e.preventDefault();e.returnValue=true;}
    });
    setInterval(()=>{if(!document.hidden)this.poll()},4200);
    if(this.queue.length&&!this.issue)this.flush();
  }
  edit(changes){
    if(!this.state)throw Error('Opening the server');
    if(this.issue)throw Error('Please check the records without synchronisation');
    const next=applyChanges(this.state,changes);
    const token=crypto.randomUUID();
    const order=Math.max(Date.now(),(this.queue.at(-1)?.order||0)+1);
    const entry={order,token,changes};
    entry.unstored=!save(PREFIX+token,entry);
    this.queue.push(entry);
    this.state=next;
    this.epoch++;
    this.badge();
    this.flush();
  }
  async flush(){
    if(this.request)return this.request;
    if(this.issue)return false;
    if(!this.queue.length)return this.online;
    this.request=this.send();
    try{return await this.request;}finally{this.request=null;}
  }
  async send(){
    while(this.queue.length&&!this.issue){
      const entry=this.queue[0];
      try{
        const {payload}=await call('/api/changes',post(entry));
        if(!payload.state?.meta?.applied?.includes(entry.token))throw Error('Not confirmed for writing');
        this.epoch++;
        this.snapshot(payload,null);
        this.onRefresh('saved');
      }catch(e){
        if(e.status===409||e.status===400){
          try{
            const r=await call('/api/state');
            this.snapshot(r.payload,r.tag);
            if(!this.base.meta.applied?.includes(entry.token)&&!this.issue){
              this.issue=e;this.conflictToken=entry.token;
            }
            this.onRefresh('conflict');
          }catch{this.online=false;this.issue=e;this.conflictToken=entry.token;}
        }else this.online=false;
        this.badge();
        return false;
      }
    }
    return this.online&&!this.issue;
  }
  async poll(force=false){
    if(this.request)return this.request;
    if(this.queue.length&&!this.issue)return this.flush();
    if(this.locked&&!force)return;
    const readId=this.readId=(this.readId||0)+1;
    const epoch=this.epoch;
    this.locked=true;
    try{
      const result=await call('/api/state',{headers:!force&&this.online&&this.etag?{'If-None-Match':this.etag}:{}});
      if(this.epoch!==epoch||this.request||readId!==this.readId)return;
      if(result){
        const prev=this.base?.meta?.revision,oldDate=this.today,was=this.online;
        this.snapshot(result.payload,result.tag);
        if(!was||force||this.base.meta.revision!==prev||this.today!==oldDate)this.onRefresh('remote');
      } else {this.online=true;this.badge();}
      if(this.queue.length&&!this.issue)await this.flush();
      return this.online;
    }catch(e){
      if(this.epoch!==epoch||readId!==this.readId)return;
      this.online=false;
      this.badge();return false;
    }finally{if(readId===this.readId)this.locked=false;}
  }
  async discardConflicts(token){
    if(!token||token!==this.conflictToken||!this.conflict)return false;
    const latest=await call('/api/state');
    if(this.conflictToken!==token)return false;
    this.epoch++;
    // A later transaction can conflict after earlier changes replayed cleanly.
    // Drop only the exact entry the user confirmed. Never discard its neighbours.
    this.queue=this.queue.filter(q=>q.token!==token);
    forget(token);
    this.snapshot(latest.payload,latest.tag);
    this.onRefresh('remote');
    const ok=await this.flush();
    return ok&&!this.issue;
  }
  async review(date,local){
    if(!await this.flush())throw Error('Reconcilable the system and then regenerate the disk');
    const {payload}=await call('/api/reviews/generate',post({date,local}),100000);
    await this.poll(true);
    return payload.reviews;
  }
}
