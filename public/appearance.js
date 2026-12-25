(() => {
  function set(){
    let pref;
    try {pref=localStorage.getItem('gp.appearance');}catch{}
    document.documentElement.dataset.theme=['light','dark'].includes(pref)?pref:(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
  }
  set();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change',set);
  addEventListener('storage',e=>{if(e.key==='gp.appearance')set()});
  addEventListener('gp-appearance',set);
})();
