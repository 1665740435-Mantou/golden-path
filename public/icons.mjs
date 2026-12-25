const paths={
  compass:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM16.6 7.4l-3.1 6.1-6.1 3.1 3.1-6.1Z',
  map:'m2 19 7.5-14 4.4 7 2.8-4 5.3 11Zm5-9 2.6 1.9 2.5-1.7',
  vault:'M4 3.5h13a2 2 0 0 1 2 2v15H5a2 2 0 0 1-2-2V5a1.5 1.5 0 0 1 1.5-1.5ZM3.5 17H19M8 3.5v8L10 10l2 1.5v-8',
  search:'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5L21 21',
  cloud:'M7 18H6a4.5 4.5 0 1 1 0-9A6.5 6.5 0 0 1 18.6 10a4 4 0 0 1-.6 8h-1m-9-4 3 3 5-5',
  offline:'M3 3l18 18M5 9a4.5 4.5 0 0 0 1 9h9M10 5a6.5 6.5 0 0 1 9 5 4 4 0 0 1 2.5 6',
  sound:'M11 5 6 9H3v6h3l5 4ZM15 8a5.5 5.5 0 0 1 0 8m3-11a9.7 9.7 0 0 1 0 14',
  mute:'M11 5 6 9H3v6h3l5 4Zm5 5 5 5m-5 0 5-5',
  sun:'M16.4 12a4.4 4.4 0 1 1-8.8 0 4.4 4.4 0 1 1 8.8 0ZM12 2v2.1M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5',
  moon:'M20.4 14.6A9 9 0 0 1 9.5 3.4a9.2 9.2 0 1 0 10.9 11.2Z',
  monitor:'M4 4h16a2 2 0 0 1 2 2v10H2V6a2 2 0 0 1 2-2Zm5 16h6m-3-4v4',
  clock:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM12 6.8V12l3.5 2',
  calendar:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4m10-4v4M3 10h18M8 14h.3m3.7 0h.3m3.7 0h.3M8 17h.3m3.7 0h.3',
  prev:'m14.5 6-6 6 6 6',next:'m9.5 6 6 6-6 6',down:'m6 9 6 6 6-6',up:'m6 15 6-6 6 6',
  pen:'M4 16 16.4 3.6a2.8 2.8 0 0 1 4 4L8 20l-5 1Zm10-10 4 4m-4 10h7',
  feather:'M20.5 3.5C18 1 14 2 11.8 4.2L5 11l-.5 8.5L13 19l7-7a6.4 6.4 0 0 0 .5-8.5ZM3 21 15 9m-4.5 4.5H18M8 9l-.1 7.1',
  plus:'M5 12h14M12 5v14',close:'m6 6 12 12M6 18 18 6',check:'m4.5 12.5 5 5L20 6.8',done:'M21 12a9 9 0 1 1-5.6-8.3M8 11.5l4 4 9-10',
  pin:'m9.3 4.7 10 10m-7.9-8.1L7 11l-3.2.6L3 13l8 8 1.4-.8L13 17l4.5-4.5M5 19l-3 3M9 5l1.5-2.5L21.5 13.5 19 15',
  flag:'M5 21V4m0 1c5-4 9 4 15 0v10c-6 4-10-4-15 0',
  start:'M7 4.8v14.4L19 12Z',pause:'M8 5v14M16 5v14',restart:'M3 12a9 9 0 1 0 2-5.8L3 8V3m0 5h5',
  more:'M5 12h.01m6.99 0h.01m6.99 0h.01',
  trash:'M3 6h18M6 6l1 15h10l1-15m-9 0V3h6v3m-5 4v7m4-7v7',
  copy:'M9 8h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2ZM3 15V5a2 2 0 0 1 2-2h10',
  enter:'M20 5v7a2 2 0 0 1-2 2H4m5-5-5 5 5 5',external:'M6 18 18 6M7 6h11v11',right:'M4 12h16m-6-6 6 6-6 6',
  undo:'M4 10h10a6 6 0 0 1 6 6v3M4 10l5-5M4 10l5 5',move:'M3 7h17m-5-5 5 5-5 5m6 5H4m5-5-5 5 5 5',
  tag:'M4 4h9l8 8-9 9-8-8ZM9 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  chart:'M4 19v-7m5 7V7m6 12V9m5 10V4',box:'M4 8h16v12H4zM3 4h18v4H3Zm6 9h6',
  hand:'M3 5h14m-4-3 4 3-4 3M21 19H7m4-3-4 3 4 3M3 12h18',
  note:'M5 3h14a2 2 0 0 1 2 2v9l-7 7H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm9 18v-7h7M8 8h8m-8 4h3',
  light:'M9 18h6m-5 3h4M8 15c-1.5-2-3-3-3-6a7 7 0 0 1 14 0c0 3-1.5 4-3 6Z',
  work:'M5 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2ZM9 7V4h6v3M3 11q9 4 18 0m-9 1v3',
  spark:'m12 2 1.6 6.9L20 11l-6.4 2.1L12 20l-1.7-6.9L4 11l6.3-2.1ZM19 16v5m-2.5-2.5h5',
  timer:'M20 14a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM9 2h6m-3 0v4m0 8 3-4m3-2 2-2',
  filter:'M3 6h18m-16 6h14M9 18h6',
  award:'M6 4h12v5a6 6 0 1 1-12 0ZM6 6H2q0 6 5 6m11-6h4q0 6-5 6m-5 3v5m-5 0h10',
};
export function icon(name,size=18) {
  return `<svg class="ico i-${name}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="${name==='start'?'currentColor':'none'}" stroke="currentColor" stroke-width="${name==='more'?3.7:1.75}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||paths.note}"/></svg>`;
}
export const esc=value=>String(value??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
export const $=(s,root=document)=>root.querySelector(s);
export const $$=(s,root=document)=>Array.from(root.querySelectorAll(s));
export function decorate(root=document){
  $$('[data-icon]',root).forEach(el=>el.outerHTML=icon(el.dataset.icon,Number(el.dataset.size)||18));
}
export const button=(fn,title,name,extra='',size=17)=>`<button type="button" class="icon" data-act="${fn}" title="${esc(title)}" aria-label="${esc(title)}" ${extra}>${icon(name,size)}</button>`;
