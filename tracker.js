import {load,save,clock,say,km} from './store.js';
import {feedback} from './plan.js';
let r=null,watch,timer,lock;
export const active=()=>!!r;
const now=()=>r.base+(r.on?(Date.now()-r.since)/1000:0);
const metres=(a,b)=>{const k=Math.PI/180;return 6371000*Math.hypot((b.longitude-a.longitude)*k*Math.cos((a.latitude+b.latitude)/2*k),(b.latitude-a.latitude)*k)};
const spoken=s=>{s=Math.round(s);return `${Math.floor(s/60)} minutes ${s%60} seconds per kilometre`};
function fix({coords:c,timestamp:t}){
  if(!r?.on||c.accuracy>25)return;
  const p={latitude:c.latitude,longitude:c.longitude,t};
  r.fix=Date.now(); r.error='';
  if(!r.last){r.last=p;return}
  const d=metres(r.last,p); if(d<4)return;
  if(d/Math.max((t-r.last.t)/1000,1)<=8)r.dist+=d;
  r.last=p;
}
async function go(){
  Object.assign(r,{on:true,since:Date.now(),last:null,recent:[]});
  watch=navigator.geolocation.watchPosition(fix,e=>{r.error=e.code===1?'Location is blocked. Allow it in Settings.':'Searching for GPS'},{enableHighAccuracy:true});
  try{lock=await navigator.wakeLock.request('screen')}catch{}
}
function halt(){r.base=now();r.on=false;navigator.geolocation.clearWatch(watch);lock?.release()}
function announce(s){say(s.name+(s.pace?'. Target '+spoken(s.pace):''))}
function pace(){const a=r.recent[0],b=r.recent.at(-1);return a&&b.t-a.t>=15&&b.d-a.d>=20?(b.t-a.t)/(b.d-a.d)*1000:null}
function tick(el){
  if(r.on){
    const t=now(); r.recent=[...r.recent,{t,d:r.dist}].filter(x=>t-x.t<=30);
    let end=0,i=0; for(;i<r.s.steps.length;i++){end+=r.s.steps[i].secs;if(t<end)break}
    if(i!==r.i){r.i=i;r.alert=t;r.recent=[];r.s.steps[i]?announce(r.s.steps[i]):say('Planned session complete. Finish when you are ready.')}
    r.left=Math.max(0,end-t);
    if(Math.floor(r.dist/1000)>r.kms){r.kms++;say(`${r.kms} kilometres completed.`)}
    const g=r.s.steps[i]?.pace,p=pace();
    if(g&&p&&t-r.alert>=25&&Date.now()-r.fix<5000){r.alert=t;say(p<g-12?'You are faster than target. Ease back.':p>g+12?'You are below target pace. Lift it gently if comfortable.':'On target. Hold this effort.')}
  }
  draw(el);
}
function draw(el){
  const p=pace(),s=r.s.steps[r.i];
  el.querySelector('#live').innerHTML=`<p class="big">${(r.dist/1000).toFixed(2)}</p>km
  <div class="card"><b>${s?s.name:'Session complete'}</b><br>${s?clock(r.left||0)+' left':''}${s?.pace?'<br>Target '+clock(s.pace)+' /km':''}</div>
  <div class="card">Time ${clock(now())}<br>Current pace ${p?clock(p):'--'}<br>Average pace ${r.dist>50?clock(now()/r.dist*1000):'--'}<br>${r.error||''}</div>`;
}
export function start(el,s,done){
  r={s,dist:0,base:0,i:-1,kms:0,alert:0,fix:0};
  el.innerHTML='<h1>'+s.title+'</h1><div id="live"></div><button class="main" id="pause">Pause</button><button id="end">Finish run</button>';
  go(); say('Run started.'); tick(el); timer=setInterval(()=>tick(el),1000);
  el.querySelector('#pause').onclick=e=>{r.on?halt():go();e.target.textContent=r.on?'Pause':'Resume'};
  el.querySelector('#end').onclick=()=>{
    if(r.on)halt(); clearInterval(timer); say('Workout complete. Well done.');
    el.innerHTML=`<h1>${km(r.dist)} in ${clock(r.base)}</h1><p>How did it feel?</p><button data-f="easy">Comfortable</button><button data-f="ok">About right</button><button data-f="hard">Hard</button>`;
    el.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{
      save('runs',[{date:Date.now(),dist:r.dist,time:r.base,title:s.title,feel:b.dataset.f},...load('runs',[])]);
      if(s.planned)feedback(b.dataset.f); r=null; done();
    });
  };
}
