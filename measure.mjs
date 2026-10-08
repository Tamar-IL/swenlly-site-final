const PORT=9381, URL_=process.argv[2]||"http://127.0.0.1:3181/he/booking", W=+(process.argv[3]||1150);
const tab=await (await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(URL_)}`,{method:"PUT"})).json();
const ws=new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r=>ws.onopen=r);
let id=0; const w=new Map();
ws.onmessage=e=>{const m=JSON.parse(e.data); if(m.id&&w.has(m.id)){w.get(m.id)(m);w.delete(m.id);}};
const send=(m,p={})=>new Promise(res=>{const i=++id;w.set(i,res);ws.send(JSON.stringify({id:i,method:m,params:p}));});
await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride",{width:W,height:1320,deviceScaleFactor:1,mobile:W<760});
await send("Page.navigate",{url:URL_}); await new Promise(r=>setTimeout(r,5000));
const js=async e=>(await send("Runtime.evaluate",{expression:e,returnByValue:true}))?.result?.result?.value;
console.log(`[${W}px]`, await js(`(()=>{
  const row=document.querySelector('.catfield .chiprow');
  const chips=[...row.querySelectorAll('.chip')];
  const widths=chips.map(c=>Math.round(c.getBoundingClientRect().width));
  const needed=widths.reduce((a,b)=>a+b,0)+ (chips.length-1)*parseFloat(getComputedStyle(row).gap||8);
  const tops=new Set(chips.map(c=>Math.round(c.getBoundingClientRect().top)));
  return 'chips '+widths.join('+')+' = '+Math.round(needed)+'px needed | column '+Math.round(row.getBoundingClientRect().width)+'px | lines used: '+tops.size;
})()`));
ws.close(); process.exit(0);
