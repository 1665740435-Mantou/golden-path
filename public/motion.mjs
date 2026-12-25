import {$,$$,icon} from './icons.mjs';
const motionQuery=matchMedia('(prefers-reduced-motion: reduce)');
const gs=window.gsap;
// A cold GPU pipeline can stall a frame. Preserve the in-between poses on
// recovery. Focus time always uses wall-clock time independently.
gs?.ticker.lagSmoothing(82,30);
const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x));
const ramp=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x);};
const running=new Set(), leaves=new Map();
const short=.14,normal=.25,slow=.41,ease='power3.out';
export const quiet=()=>!gs||motionQuery.matches||document.hidden;
function track(tween){
  running.add(tween);
  for(const key of ['onComplete','onInterrupt']){
    const old=tween.eventCallback(key);
    tween.eventCallback(key,()=>{running.delete(tween);old?.()});
  }
  return tween;
}
function settle(){
  for(const t of [...running])t.progress(1);
  leaves.forEach(f=>f.end());
  parallax(0,0,true);
}
motionQuery.addEventListener('change',settle);
document.addEventListener('visibilitychange',()=>{if(document.hidden)settle()});
export function reveal(node,offset=8,axis='y',time=normal){
  if(!node||quiet())return;
  gs.killTweensOf(node,'x,y,scale,opacity');
  track(gs.fromTo(node,{[axis]:offset,opacity:.61},{[axis]:0,opacity:1,clearProps:'transform,opacity',ease,duration:time}));
}
export function drawIn(node,after){
  if(!node||quiet()){after?.();return;}
  gs.killTweensOf(node);
  track(gs.fromTo(node,{y:7,scale:.978,opacity:.15},{y:0,scale:1,opacity:1,ease,duration:normal,clearProps:'transform,opacity',onComplete:after}));
}
export function fadeOut(node,after){
  if(!node||quiet()){after();return;}
  gs.killTweensOf(node);
  track(gs.to(node,{y:5,scale:.987,opacity:0,duration:short,ease:'power2.in',clearProps:'transform,opacity',onComplete:after}));
}
export function nudge(node){
  if(!node||quiet())return;
  gs.killTweensOf(node);
  track(gs.fromTo(node,{x:-3},{x:0,duration:.26,ease:'elastic.out(1,.43)',clearProps:'transform'}));
}
export function mark(node){
  if(!node)return;
  node.classList.remove('marked');
  void node.offsetWidth;
  node.classList.add('marked');
}
const underlines=new WeakMap();
export function underline(nav,instant=false) {
  const target=nav?.querySelector('[aria-current=page],.active'),bar=nav?.querySelector('.nav-line');
  if(!target||!bar||!target.offsetWidth)return;
  const left=target.offsetLeft, width=target.offsetWidth;
  let state=underlines.get(nav);
  if(!state){state={left,width};underlines.set(nav,state);}
  const same=state.bar===bar&&state.end===left&&state.span===width;
  if(same&&!instant)return;
  Object.assign(state,{bar,end:left,span:width});
  function draw(){bar.style.transform=`translate3d(${state.left}px,0,0) scaleX(${state.width})`;}
  gs?.killTweensOf(state);
  if(instant||quiet()||state.left===left&&state.width===width){state.left=left;state.width=width;draw();return;}
  draw();
  track(gs.to(state,{left,width,ease:'power3.inOut',duration:normal,onUpdate:draw}));
}
export function flipNumber(node,was,now){
  if(!node||String(was)===String(now))return;
  node.textContent=now;
  if(quiet())return;
  const up=Number(was)<Number(now)?1:-1;
  gs.killTweensOf(node);
  track(gs.fromTo(node,{y:up*5,opacity:.4},{y:0,opacity:1,ease:'back.out(1.05)',duration:.24,clearProps:'transform,opacity'}));
}
let trip={u:0},trailReady=false, waypointKey='';
function sunrise(){
  const sun=$('#dawn'),birds=$('#gulls');
  if(!sun||!birds||quiet())return;
  // Only the opening scene plays. All controls are live from frame one.
  const sky={u:0};
  const draw=()=>{
    const v=1-sky.u;
    sun.setAttribute('transform',`translate(0 ${v*40})`);
    birds.setAttribute('transform',`translate(${-v*20} ${v*6})`);
    birds.style.opacity=String(.3+.7*sky.u);
  };
  const stop=()=>{sun.removeAttribute('transform');birds.removeAttribute('transform');birds.style.opacity=''};
  draw();
  track(gs.to(sky,{u:1,duration:.85,ease:'power3.out',onUpdate:draw,onComplete:stop,onInterrupt:stop}));
}
export function route({progress,steps},instant=false){
  const path=$('#trailProgress'),dot=$('#traveller');
  if(!path)return;
  const length=path.getTotalLength();
  const k=steps.length+'-'+steps.map(p=>Math.round(p*100)).join();
  const newWaypoints=k!==waypointKey;
  if(newWaypoints){
    waypointKey=k;
    $('#waypoints').innerHTML=steps.filter((_,i)=>i%Math.ceil(steps.length/9)===0||i===steps.length-1).map(u=>{
      const p=path.getPointAtLength(length*u);
      return `<circle cx="${p.x}" cy="${p.y}" r="4" data-u="${u}" fill="#fcf4cf" stroke="#9a6b28" stroke-width="1.55"/>`;
    }).join('');
  }
  if(newWaypoints)fitArt();
  const points=$$('#waypoints circle');
  const draw=()=>{
    const p=path.getPointAtLength(trip.u*length);
    dot.setAttribute('transform',`translate(${p.x} ${p.y})`);
    path.style.strokeDashoffset=length*(1-trip.u);
    for(const point of points)point.setAttribute('fill',Number(point.dataset.u)<=trip.u?'#ffbc23':'#fcf4cf');
  };
  path.style.strokeDasharray=length;
  if(trailReady && !newWaypoints && !instant && !quiet() && trip.target===progress)return;
  const was=trip.u;
  gs?.killTweensOf(trip);trip.target=progress;
  if(progress!==1)flagAnimation?.kill();
  const entering=!trailReady;trailReady=true;
  if(entering&&!quiet())sunrise();
  if((instant&&!entering)||quiet()||was===progress){
    trip.u=progress;draw();return;
  }
  draw();
  const duration=.32+Math.sqrt(Math.abs(progress-was))*.48;
  const inner=$('#bead circle');
  gs.killTweensOf(inner);
  inner.setAttribute('r',14);inner.style.opacity='.36';
  track(gs.to(trip,{u:progress,duration,ease:'power2.inOut',onUpdate:draw,onComplete:()=>{
    if(quiet())return;
    if(progress===1&&was<1)waveFlag();
    if(entering)return;
    track(gs.fromTo(inner,{attr:{r:8},opacity:.85},{attr:{r:22},opacity:0,duration:.44,ease:'power2.out',onComplete:()=>{
      inner.setAttribute('r',14);inner.style.opacity='.36';
    }}));
  }}));
}
let flagAnimation;
function waveFlag(){
  const flag=$('.pennant');
  if(!flag||quiet())return;
  const wave={x:0};
  flagAnimation?.kill();
  const rest=flag.dataset.rest||flag.getAttribute('d');
  flag.dataset.rest=rest;
  const reset=()=>flag.setAttribute('d',rest);
  flagAnimation=track(gs.to(wave,{x:1,ease:'none',duration:.82,onUpdate:()=>{
    const dx=Math.sin(wave.x*4*Math.PI)*Math.pow(1-wave.x,1.7);
    flag.setAttribute('d',`M578 37c13 -5 19 ${7-6*dx} ${37+3*dx} ${1+8*dx}l-9 8 7 8 C600 ${59-7*dx} 589 48 578 53Z`);
  },onComplete:reset,onInterrupt:reset}));
}
function fitArt(){
  const box=$('#scenery').getBoundingClientRect();
  if(!box.width||!box.height)return;
  const x=Math.sqrt(3.2*box.height/box.width),y=1/x;
  // The ridge can span any aspect ratio. Sun, markers and rings stay round.
  $('#sunDisk')?.setAttribute('transform',`translate(438 79) scale(${x} ${y}) translate(-438 -79)`);
  $('#bead')?.setAttribute('transform',`scale(${x} ${y})`);
  for(const node of $$('#waypoints circle')){
    const a=node.getAttribute('cx'),b=node.getAttribute('cy');
    node.setAttribute('transform',`translate(${a} ${b}) scale(${x} ${y}) translate(-${a} -${b})`);
  }
}
let sky,mountains;
function parallax(x,y,immediate=false){
  if(!gs)return;
  sky=$('#skyLayer');mountains=$('#rangeLayer');
  if(!sky||!mountains)return;
  for(const [object,depth] of [[sky,1],[mountains,.5]]){
    const v={x:x*depth,y:y*depth};
    if(immediate){gs.killTweensOf(object);gs.set(object,v);}
    else track(gs.to(object,{...v,duration:.43,overwrite:true,ease:'power2.out'}));
  }
}
export function connectLandscape(){
  const hero=$('#hero');
  if(window.ResizeObserver)new ResizeObserver(fitArt).observe($('#scenery'));
  else addEventListener('resize',fitArt);
  let frame=0;
  hero.addEventListener('pointermove',e=>{
    if(quiet()||e.pointerType!=='mouse'||frame)return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      const rect=hero.getBoundingClientRect();
      if(quiet()||rect.width<640)return;
      parallax(((e.clientX-rect.left)/rect.width-.5)*10,((e.clientY-rect.top)/rect.height-.5)*6);
    });
  });
  hero.addEventListener('pointerleave',()=>{cancelAnimationFrame(frame);frame=0;if(!quiet())parallax(0,0)});
}
// Measure only visible participants and their nearby neighbours. A second
// interaction samples the current transformed rectangle, not its old destination.
export function positions(){
  const records=new Map();
  if(quiet())return records;
  for(const el of $$('.pane:not([hidden]) [data-key]')){
    const r=el.getBoundingClientRect();
    if(r.width>0&&r.bottom>-160&&r.top<innerHeight+160)records.set(el.dataset.key,r);
  }
  records.bars=new Map($$('.floor:not([hidden]) .mini-progress i').map(b=>[b.closest('[data-floor]').dataset.floor,b.getBoundingClientRect().width/(b.parentNode.offsetWidth||1)]));
  return records;
}
export function reflow(records,delay=0){
  if(quiet()||!records?.size)return;
  let count=0;
  const queue=[];
  for(const el of $$('.pane:not([hidden]) [data-key]')){
    const r=records.get(el.dataset.key);
    if(!r||!el.offsetWidth)continue;
    const q=el.getBoundingClientRect();
    if(Math.abs(q.width-r.width)>3)continue;
    const parent=el.parentElement.closest('[data-key]');
    const parentRect=parent&&records.get(parent.dataset.key);
    const now=parentRect&&parent.getBoundingClientRect();
    const x=r.left-q.left-(now?parentRect.left-now.left:0);
    const y=r.top-q.top-(now?parentRect.top-now.top:0);
    if(Math.abs(x)+Math.abs(y)<.85||Math.abs(y)>innerHeight)continue;
    queue.push([el,x,y]);
    if(++count>=18)break;
  }
  for(const b of $$('#pane-map:not([hidden]) .mini-progress i')){
    const before=records.bars?.get(b.closest('[data-floor]').dataset.floor);
    const now=b.getBoundingClientRect().width/(b.parentNode.offsetWidth||1);
    if(!Number.isFinite(before)||Math.abs(now-before)<.002)continue;
    track(gs.fromTo(b,{scaleX:before},{scaleX:now,duration:.48,ease:'power3.inOut'}));
  }
  for(const [el,x,y] of queue){
    track(gs.fromTo(el,{x,y},{x:0,y:0,delay,duration:.31,ease:'power3.out',clearProps:'transform',overwrite:'auto'}));
  }
}


// Expansion animates just one clipped wrapper. Sampling the current height
// before updating state lets a second click reverse a partially open panel.
const apertures=new WeakMap();
export function fold(selector,expand,commit){
  const prev=$(selector),wrapping=prev?.querySelector(':scope > .aperture');
  const before=wrapping||prev?.lastElementChild;
  const body=wrapping?.firstElementChild||before;
  const visible=body?.matches('.floor-room,.fold-body');
  const oldHeight=visible?before.getBoundingClientRect().height:0;
  const priorOpacity=visible?Number(getComputedStyle(body).opacity):0;
  const priorRun=wrapping&&apertures.get(wrapping);
  if(priorRun)priorRun.kill();
  commit();
  const target=$(selector);
  if(!target||quiet())return;
  const content=expand?target.lastElementChild:body;
  if(!content?.matches('.floor-room,.fold-body'))return;
  const wrap=document.createElement('div');
  wrap.className='aperture';
  wrap.inert=!expand;
  target.append(wrap);wrap.append(content);
  const full=wrap.offsetHeight;
  const stop=()=>{
    if(expand)wrap.replaceWith(content);else wrap.remove();
    content.style.removeProperty('opacity');
    content.style.removeProperty('translate');
    apertures.delete(wrap);
  };
  if(!full){stop();return;}
  const v={height:oldHeight,a:priorOpacity};
  const draw=()=>{
    wrap.style.height=v.height+'px';
    content.style.opacity=String(v.a);
    content.style.translate='0 '+(-8*(1-v.a))+'px';
  };
  draw();
  apertures.set(wrap,track(gs.to(v,{height:expand?full:0,a:expand?1:0,
    duration:(expand?.28:.22)*clamp(Math.abs(oldHeight-(expand?full:0))/full+.27,.45,1),
    ease:expand?'power3.out':'power2.inOut',onUpdate:draw,onComplete:stop,onInterrupt:stop})));
}
function pose(node) {
  const b=node.getBoundingClientRect(),tr=getComputedStyle(node).transform;
  const m=tr==='none'?new DOMMatrixReadOnly():new DOMMatrixReadOnly(tr);
  return {x:b.x+b.width/2,y:b.y+b.height/2,w:Math.hypot(m.a,m.b)*node.offsetWidth,
    h:Math.hypot(m.c,m.d)*node.offsetHeight,a:Math.atan2(m.b,m.a)*180/Math.PI};
}
const cardRuns=new Map();
export function fan(expand,commit) {
  const before=new Map();
  if(!quiet())for(const el of $$('#reviewBody .review'))before.set(el.dataset.key,pose(el));
  cardRuns.forEach(t=>t.kill());
  commit();
  if(!before.size||quiet())return;
  const cards=$$('#reviewBody .review');
  const layout=cards.map(el=>[el,before.get(el.dataset.key),pose(el)]);
  for(const [el,origin,target] of layout){
    if(!origin||!target?.w||!target.h)continue;
    const i=cards.indexOf(el),v={t:0};
    const draw=()=>{
      const u=1-v.t,dx=(origin.x-target.x)*u,dy=(origin.y-target.y)*u;
      const bend=Math.sin(Math.PI*v.t);
      const a=target.a+(origin.a-target.a)*u+(i-1.5)*bend*1.2;
      el.style.transform=`translate3d(${dx}px,${dy-bend*(8+3*i)}px,0) rotate(${a}deg) scale(${1+u*(origin.w/target.w-1)},${1+u*(origin.h/target.h-1)})`;
    };
    const reset=()=>{el.style.removeProperty('transform');cardRuns.delete(el)};
    draw();
    cardRuns.set(el,track(gs.to(v,{t:1,delay:(expand?3-i:i)*.023,duration:expand?.42:.36,ease:'power3.inOut',onUpdate:draw,onComplete:reset,onInterrupt:reset})));
  }
}
export function growBars(nodes){
  if(!nodes.length||quiet())return;
  track(gs.fromTo(nodes,{scaleY:0},{scaleY:1,stagger:.026,ease:'power3.out',delay:.08,duration:.38,clearProps:'transform'}));
}

// A crease is the intersection of a moving plane and the original rectangle.
// Clip the printed face on one side and mirror the other onto the reverse.
// Both respond directly to a corner drag, including when it reverses.
function cut(poly,dist,side){
  const points=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],p=dist(a)*side,q=dist(b)*side;
    if(p<=0)points.push(a);
    if((p>0)!==(q>0)){
      const t=p/(p-q);
      points.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
    }
  }
  return points;
}
const coord=pts=>pts.map(([x,y])=>x.toFixed(1)+'px '+y.toFixed(1)+'px').join(',');
export function lift(el,dragging=false) {
  if(quiet()||!el||el.closest('[hidden]'))return null;
  const id=el.dataset.id;
  leaves.get(id)?.end();
  const rect=el.getBoundingClientRect(),w=rect.width,h=rect.height;
  if(!w||rect.bottom<0||rect.top>innerHeight||h>innerHeight*1.75)return null;
  const host=document.createElement('div'),face=el.cloneNode(true);
  host.className='paper-flight';
  Object.assign(host.style,{left:rect.x+'px',top:rect.y+'px',width:w+'px',height:h+'px'});
  face.removeAttribute('id');face.removeAttribute('data-key');face.removeAttribute('data-id');
  face.querySelectorAll('[id],[data-id],[data-key]').forEach(x=>{
    x.removeAttribute('id');x.removeAttribute('data-id');x.removeAttribute('data-key');
  });
  face.style.cssText='width:100%;height:100%;margin:0;min-height:0;transform:none;translate:none;opacity:1;';
  face.classList.add('lift-face');
  const bg=getComputedStyle(el).backgroundColor;
  if(!el.matches('.sheet'))face.style.background='var(--paper)';
  host.append(face);
  // Keep the moving crease in one small raster plane. A new SVG gradient on
  // every pointer move makes some Windows GPU drivers compile new shaders.
  const back=document.createElement('canvas'),dpr=Math.min(2,window.devicePixelRatio||1);
  const pad=Math.ceil(Math.min(174,h*.6,w*.6));
  const width=w+2*pad,height=h+2*pad;
  back.className='reverse';
  back.width=Math.ceil(width*dpr);back.height=Math.ceil(height*dpr);
  Object.assign(back.style,{width:width+'px',height:height+'px',left:-pad+'px',top:-pad+'px'});
  const ctx=back.getContext('2d',{willReadFrequently:true});
  if(!ctx)return null;
  ctx.setTransform(dpr,0,0,dpr,pad*dpr,pad*dpr);
  const shade=bg==='rgba(0, 0, 0, 0)'?getComputedStyle(document.documentElement).getPropertyValue('--paper').trim():bg;
  const dark=document.documentElement.dataset.theme==='dark';
  host.append(back);
  function backing(points,nx,ny,edge,tail){
    ctx.clearRect(-pad,-pad,width,height);
    if(points.length<3)return;
    const shape=new Path2D();
    shape.moveTo(...points[0]);
    for(const pt of points.slice(1))shape.lineTo(...pt);
    shape.closePath();
    ctx.save();
    ctx.translate(-4,-5);ctx.fillStyle='#30201118';ctx.fill(shape);
    ctx.translate(2,2.5);ctx.fillStyle='#38251018';ctx.fill(shape);
    ctx.translate(1,1.3);ctx.fillStyle='#2f211120';ctx.fill(shape);
    ctx.restore();
    const gradient=ctx.createLinearGradient(nx*edge,ny*edge,nx*(edge-tail),ny*(edge-tail));
    for(const [stop,color] of [[0,dark?'#100f0c':'#917142'],[.09,shade],[.235,dark?'#776c53':'#fffbed'],[.54,shade],[.94,shade],[1,dark?'#665d47':'#fff9de']])gradient.addColorStop(stop,color);
    ctx.fillStyle=gradient;
    ctx.fill(shape);
    ctx.strokeStyle=dark?'#ffffff25':'#ffffffa0';ctx.lineWidth=.72;ctx.stroke(shape);
  }
  const state={p:0,theta:Math.PI/4},poly=[[0,0],[w,0],[w,h],[0,h]];
  // When the tip is held, the crease is the perpendicular bisector between
  // finger and fixed corner. Release rolls the backing and carries it away.
  const corner=el.matches('.can-tear')?Math.min(32,(el.querySelector('.curl')?.offsetWidth||33)*.69):3;
  const previous=el.style.visibility;
  let disposed=false,committed=false,releaseAt=0,restoreEl=null;
  if(dragging)el.style.visibility='hidden';
  function end(){
    if(disposed)return;
    disposed=true;
    gs.killTweensOf(state);
    if(el.isConnected)el.style.visibility=previous;
    if(restoreEl)restoreEl.style.visibility='';
    host.remove();leaves.delete(id);
  }
  function draw(){
    if(disposed)return;
    const {p,theta}=state,nx=Math.cos(theta),ny=Math.sin(theta);
    const edge=(w*nx+h*ny-corner)*(1-p);
    const dist=([x,y])=>x*nx+y*ny-edge;
    const on=cut(poly,dist,1),off=cut(poly,dist,-1);
    face.style.clipPath=on.length?'polygon('+coord(on)+')':'inset(100%)';
    const t=clamp((p-releaseAt)/Math.max(.01,1-releaseAt));
    const roll=ramp(.04,.94,t);
    const depth=(corner+(w*nx+h*ny-corner)*p);
    const bend=1+Math.min(1,Math.max(58,Math.min(w,h)*.88)/depth)*(1-.65*roll);
    const folded=off.map(point=>{
      const d=dist(point)*bend;
      return [point[0]-d*nx,point[1]-d*ny];
    });
    backing(folded,nx,ny,edge,(bend-1)*depth);
    const q=ramp(.1,1,t);
    host.style.transform=`translate3d(${q*29}px,${q*(22+h*.37)}px,0) rotate(${-q*8}deg) scale(${1-.34*q})`;
    host.style.opacity=1-ramp(.53,.99,t);
  }
  const handle={id,host,end,update(dx,dy,ready){
      if(disposed)return;
      const inset=corner*Math.SQRT2;
      const theta=state.theta=clamp(Math.atan2(dy+inset,dx+inset),.33,1.26);
      const nx=Math.cos(theta),ny=Math.sin(theta);
      const movement=Math.max(0,dx*nx+dy*ny);
      releaseAt=state.p=clamp(movement*.5/(w*nx+h*ny-corner),0,.64);
      face.classList.toggle('accepted',ready);
      draw();
    },get progress(){return state.p},
    finish(accept,done=false){
      if(disposed)return;
      committed=accept;
      face.classList.toggle('accepted',done&&accept);
      gs.killTweensOf(state);
      if(quiet()){end();return;}
      const left=accept?1-state.p:state.p;
      track(gs.to(state,{p:accept?1:0,theta:accept?.58:Math.PI/4,
        duration:accept?.17+.25*left:.15+.18*left,ease:accept?'power1.inOut':'power3.out',
        onUpdate:draw,onComplete:end}));
    },
    restore(target){
      if(!committed||disposed||!target){end();return false;}
      const r=target.getBoundingClientRect();
      if(!r.width||Math.abs(r.x-rect.x)>5||Math.abs(r.y-rect.y)>8){end();return false;}
      restoreEl=target;
      target.style.visibility='hidden';face.classList.remove('accepted');
      gs.killTweensOf(state);
      track(gs.to(state,{p:0,theta:Math.PI/4,duration:.18+.18*state.p,
        onUpdate:draw,ease:'power2.out',onComplete:end,onInterrupt:()=>{target.style.visibility=''}}));
      return true;
    }
  };
  leaves.set(id,handle);
  $('#effects').append(host);draw();
  return handle;
}

export function land(el,animatePrint=false){
  if(!el||!el.isConnected||quiet())return;
  const rect=el.getBoundingClientRect();
  if(!rect.width||rect.bottom<0||rect.top>innerHeight)return;
  if(leaves.get(el.dataset.id)?.restore(el))return;
  const tray=$('#composer .slot').getBoundingClientRect();
  const ticket=animatePrint&&tray.top>40&&tray.top<rect.top-10&&rect.top-tray.top<innerHeight*.6;
  if(ticket){
    const pip=document.createElement('div');
    pip.className='receipt';
    const w=Math.min(rect.width,200);
    const center=clamp(rect.left+rect.width/2,tray.left+w/2,tray.right-w/2);
    Object.assign(pip.style,{top:tray.bottom+'px',left:center-w/2+'px',width:w+'px',background:getComputedStyle(el).backgroundColor});
    $('#effects').append(pip);
    const remove=()=>pip.remove();
    track(gs.fromTo(pip,{scaleY:.04,opacity:0},{duration:.32,keyframes:[
      {scaleY:1,opacity:.94,duration:.12,ease:'power2.out'},
      {y:Math.min(122,rect.top-tray.bottom),rotation:-1,opacity:0,duration:.2,ease:'power2.inOut'}
    ],onComplete:remove,onInterrupt:remove}));
  }
  track(gs.fromTo(el,{y:ticket?-29:-10,opacity:0,scale:.987,rotationX:ticket?14:4,rotation:ticket?-.9:-.25,transformPerspective:900},
    {y:0,scale:1,rotationX:0,rotation:0,opacity:1,delay:ticket?.12:0,duration:.36,ease:'back.out(1.02)',clearProps:'transform,opacity',overwrite:'auto'}));
}
export function celebrate(el){
  if(!el||quiet())return;
  const r=el.getBoundingClientRect();
  if(!r.width||r.bottom<0||r.top>innerHeight)return;
  const p=document.createElement('span');
  p.className='stamp';
  Object.assign(p.style,{left:r.left+r.width*.5+'px',top:r.top+r.height*.45+'px'});
  p.innerHTML=icon('check',28);
  $('#effects').append(p);
  const dispose=()=>p.remove();
  track(gs.fromTo(p,{scale:.52,opacity:0,rotation:-13},{keyframes:[
    {scale:1,rotation:-6,opacity:1,duration:.24,ease:'back.out(1.5)'},{y:-14,opacity:0,delay:.18,duration:.21,ease:'power2.in'}
  ],onComplete:dispose,onInterrupt:dispose}));
}
export function cancelFlights(){
  for(const leaf of [...leaves.values()])leaf.end();
  for(const node of $$('#effects .receipt,#effects .stamp')){gs?.killTweensOf(node);node.remove();}
}

export function cornerGesture(onComplete){
  let current=null,suppressUntil=0,gripAfterDrag=null;
  const clear=()=>{
    if(!current)return;
    const c=current;current=null;
    c.card.classList.remove('dragging','ready');
    c.layer?.finish(false);
  };
  document.addEventListener('pointerdown',e=>{
    const grip=e.target.closest('.curl');
    if(!grip||e.button!==0||!e.isPrimary)return;
    clear();
    const card=grip.closest('[data-key]');
    if(!card)return;
    grip.setPointerCapture(e.pointerId);
    current={grip,card,x:e.clientX,y:e.clientY,id:e.pointerId,
      trigger:clamp(card.offsetWidth*.2,58,86),armed:false};
  });
  document.addEventListener('pointermove',e=>{
    const c=current;
    if(!c||e.pointerId!==c.id)return;
    const dx=c.x-e.clientX,dy=c.y-e.clientY;
    if(!c.moved&&Math.hypot(dx,dy)<6)return;
    if(!c.moved){
      c.moved=true;c.layer=lift(c.card,true);
      c.card.classList.add('dragging');
    }
    const travel=dx*.79+dy*.61;
    c.armed=travel>c.trigger-(c.armed?5:0);
    c.layer?.update(Math.max(0,dx),Math.max(0,dy),c.armed);
    c.card.classList.toggle('ready',c.armed);
  });
  document.addEventListener('pointerup',e=>{
    if(!current||e.pointerId!==current.id)return;
    const c=current;current=null;
    c.card.classList.remove('dragging','ready');
    if(!c.moved)return;
    suppressUntil=performance.now()+280;gripAfterDrag=c.grip;
    if(c.armed&&c.card.isConnected)onComplete(c.card,c.layer);else c.layer?.finish(false);
  });
  document.addEventListener('click',e=>{
    if(performance.now()<suppressUntil&&e.detail&&gripAfterDrag?.contains(e.target)){e.preventDefault();e.stopImmediatePropagation();suppressUntil=0;}
  },true);
  for(const event of ['lostpointercapture','pointercancel'])document.addEventListener(event,e=>{
    if(e.pointerId===current?.id){current.card.classList.remove('dragging','ready');clear();}
  });
  addEventListener('blur',clear);
  addEventListener('resize',clear);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()});
  motionQuery.addEventListener('change',clear);
}
