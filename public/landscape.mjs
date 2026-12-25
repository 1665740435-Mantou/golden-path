// A miniature ink landscape, drawn once. The ridge, milestones and traveller
// share the same path so a partial climb never restarts from the foot.
const f=n=>Math.round(n*10)/10;
const stroke=(d,color,width=1,extra='')=>`<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" ${extra}/>`;
function randomStream(start){
  let x=start;
  return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296};
}
function range(points,roughness,seed) {
  const rand=randomStream(seed);
  const yAt=[];
  const line=(x,y,X,Y)=>{
    if(X-x<=2){yAt[x]=y;yAt[x+1]=(Y+y)/2;yAt[X]=Y;return;}
    const mid=(x+X)>>1,v=y+(Y-y)*(mid-x)/(X-x)+(rand()-.5)*Math.pow(X-x,.7)*roughness;
    line(x,y,mid,v);line(mid,v,X,Y);
  };
  for(let i=1;i<points.length;i++)line(...points[i-1],...points[i]);
  return yAt;
}
function ridge(points,color,roughness,seed,style=''){
  const heights=range(points,roughness,seed);
  const r=randomStream(seed+15483),first=points[0][0],end=points.at(-1)[0];
  let d=`M${first},275`,shadow='',hatch='',shine='';
  for(let i=first;i<=end;i+=2) d+=`L${i} ${f(heights[i])}`;
  d+=`L${end} 275Z`;
  if(style){
    for(let x=first+3;x<end-3;x+=3+Math.round(r()*5)){
      const y=heights[x],slant=heights[x+3]-heights[x-3];
      const len=(style==='close'?21:9)+r()*26;
      const path=`M${x} ${f(y+.6)}q${f(-len*.26)} ${f(len*.67)} ${f(-len*1.15)} ${f(len)}`;
      if(slant>1)shadow+=path+`l${f(5+13*r())} -5Z`;
      else if(r()<.66)shine+=path;
      if(style==='close')for(let j=1;j<4;j++){
        const a=x-j*2,dy=4+r()*len*.8;
        hatch+=`M${a} ${f(y+dy)}q-8 5 ${f(-9-r()*22)} ${f(7+r()*6)}`;
      }
    }
  }
  const id='edge'+seed;
  return `<path fill="${color}" d="${d}"/>${style?`<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})"><path d="${shadow}" fill="#523216" opacity=".115"/>${stroke(shine,'#fff6d6',.85,'opacity=".33"')}${stroke(hatch,'#552e0e',.6,'opacity=".17"')}</g>`:''}`;
}
function pines(points,seed,ink,minHeight,maxHeight,density){
  const r=randomStream(seed+3133),heights=range(points,.38,seed);
  let path='';
  for(let x=points[0][0];x<points.at(-1)[0];x+=Math.max(2,Math.floor(density*(r()+.38)))){
    const height=minHeight+(maxHeight-minHeight)*r()**3,y=heights[x]+4-height,lean=r()*2;
    const spread=height*.19;
    path+=`M${x} ${f(y)}`;
    for(let i=1;i<=6;i++){
      const a=i/6;
      path+=`L${f(x-a*spread*(r()*.4+.8))} ${f(y+a*height*.95)}l${f(spread*a*.48)} ${f(-a*height*.07)}`;
    }
    path+=`L${f(x+lean)} ${f(y+height+.6)}`;
    for(let i=6;i>=1;i--){
      const a=i/6;
      path+=`L${f(x+a*spread*(r()*.4+.8)+lean)} ${f(y+a*height*.95)}l${f(-spread*a*.71)} ${f(-a*height*.105)}`;
    }
    path+='Z';
  }
  return ridge(points,ink,.38,seed)+`<path d="${path}" fill="${ink}"/>`;
}
const pathD='M174 239C215 215 278 213 308 201S276 192 304 180 403 170 405 155 364 145 412 130 530 129 522 114 486 109 517 96Q539 85 576 79';
export function landscape(){
  const gradient=(id,start,end)=>`<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="var(--${start})"/><stop offset="1" stop-color="var(--${end})"/></linearGradient>`;
  const far=ridge([[0,177],[108,144],[207,171],[294,111],[347,129],[438,85],[496,119],[557,92],[641,111],[712,59],[789,90],[840,63]],'url(#far)',1.18,9,'far');
  const side=ridge([[0,140],[140,195],[257,136],[306,148],[356,113],[390,134],[442,153],[527,122],[599,150],[700,97],[718,107],[792,74],[840,92]],'url(#side)',.98,14,'far');
  const middle=ridge([[0,204],[166,173],[264,193],[330,171],[420,150],[474,144],[538,162],[660,117],[730,155],[783,131],[840,117]],'var(--range-mist)',.78,8);
  const main=ridge([[0,251],[102,217],[197,212],[245,190],[303,165],[353,147],[419,118],[453,117],[492,99],[522,91],[552,83],[576,73],[591,78],[611,99],[636,115],[706,148],[783,122],[840,98]],'url(#rock)',.65,19,'close');
  const low=pines([[416,255],[486,232],[527,213],[586,186],[643,167],[715,126],[781,106],[840,99]],51,'var(--pine-far)',5,21,4.8);
  const mid=pines([[506,254],[588,220],[647,196],[680,175],[723,167],[771,149],[840,118]],23,'var(--pine-mid)',8,39,5.9);
  const front=pines([[572,262],[653,224],[701,211],[748,189],[775,191],[840,165]],34,'var(--pine)',14,74,9.1);
  const trees=pines([[53,261],[114,219],[165,223],[221,255]],103,'var(--pine-mid)',5,34,7.1);
  const gulls=[[286,77,1],[310,72,.7],[333,61,.87],[678,51,.72],[691,42,.42]].map(([x,y,z])=>`<path transform="translate(${x} ${y}) scale(${z})" d="M-9 -4Q-3 -4 0 0Q4 -4 10 -3Q4 -2 0 2Z" fill="var(--wing)"/>`).join('');
  const sunLines=Array.from({length:19},(_,i)=>`M299 ${i*3+89}h220`).join('');
  const lakeLines=Array.from({length:14},(_,i)=>`M${115+13*(i%5)} ${173+3*i}h${122-(i%5)*16}`).join('');
  return `<svg class="art" viewBox="0 0 800 250" preserveAspectRatio="none" aria-hidden="true">
  <defs>
    ${gradient('far','far-top','far-base')}${gradient('side','side-top','side-base')}${gradient('rock','hill-top','hill-base')}
    ${gradient('daylight','sun-top','sun-base')}
    <clipPath id="sunclip"><circle cx="438" cy="79" r="50"/></clipPath>
    <linearGradient id="ribbon" x1="0" y1="1" x2="1" y2="0">
      <stop stop-color="#fef0a4"/><stop offset=".5" stop-color="#ffc446"/><stop offset="1" stop-color="#fff2a7"/>
    </linearGradient>
  </defs>
  <g id="skyLayer"><g id="dawn"><g id="sunDisk">
    <circle cx="438" cy="79" r="65" fill="none" stroke="var(--sun-top)" stroke-width=".6" opacity=".4"/>
    <circle cx="438" cy="79" r="50" fill="url(#daylight)"/>
    ${stroke(sunLines,'var(--sky)',1.1,'clip-path="url(#sunclip)" opacity=".45"')}</g></g>
    <g fill="var(--sky-glint)" opacity=".86">
      <path d="M526 45l92-3c9-9 22-8 31-2q10-2 13 1l50 2Z"/>
      <path d="M168 95l100-4q7-7 16-2 8-2 17 2l60 1Z"/>
      <path d="M319 56l54-2q13-7 21-1l59 1Z"/>
    </g>
    <g id="gulls">${gulls}</g>
  </g>
  <g id="rangeLayer">${far}${side}${middle}${stroke(lakeLines,'var(--sky-glint)',1.3,'opacity=".68"')}</g>
  <g id="hillLayer">
    ${main}
    <path d="M360 254Q453 207 459 194C470 174 524 173 510 158Q505 150 540 142L601 124 587 115Q576 111 583 103L576 73Q601 83 611 98L686 123V264Z" fill="var(--ridge-shade)" opacity=".23"/>
    ${low}${mid}${trees}${front}
    <g id="mountFlag"><path d="M577 79V36" stroke="var(--pole)" stroke-width="2.1" stroke-linecap="round"/>
      <path class="pennant" fill="#dc4624" d="M578 37c11-5 21 7 37 1l-9 8 7 8c-14 5-24-7-35-1Z"/>
      <path d="M578 37q8-2 15 2v15q-8-4-15-1" fill="#f56827"/>
    </g>
    <g id="trail" stroke-linejoin="round" stroke-linecap="round">
      ${stroke(pathD,'var(--trail-shadow)',7,'opacity=".44"')}
      ${stroke(pathD,'#fff6dc',3,'opacity=".95"')}
      ${stroke(pathD,'var(--trail-ink)',1.4,'stroke-dasharray="1 6" opacity=".82"')}
      ${stroke(pathD,'url(#ribbon)',4,'id="trailProgress"')}
      <g id="waypoints"></g>
      <g id="traveller"><g id="bead"><circle r="14" fill="#fff7cf" opacity=".36"/><circle r="8.2" fill="#fffbed" stroke="#935117" stroke-width="1.3"/><circle r="5" fill="#ef5624"/></g></g>
    </g>
  </g>
  </svg>`;
}
