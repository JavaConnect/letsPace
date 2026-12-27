import {load,save,clock,say,km} from './store.js';
import {feedback} from './plan.js';
let r=null,watch,timer,lock,map,line,dot;
export const active=()=>!!r;
const now=()=>r.base+(r.on?(Date.now()-r.since)/1000:0);
const metres=(a,b)=>{const k=Math.PI/180;return 6371000*Math.hypot((b[1]-a[1])*k*Math.cos((a[0]+b[0])/2*k),(b[0]-a[0])*k)};
const spoken=s=>{s=Math.round(s);return `${Math.floor(s/60)} minutes ${s%60} seconds`};
// Kalman filter: trusts precise fixes more than vague ones
function smooth(c,t){
  const z=[c.latitude,c.longitude];
  if(!r.k){r.k={p:z,v:c.accuracy**2,t};return z}
  r.k.v+=Math.max(0,(t-r.k.t)/1000)*16; r.k.t=t;
  const g=r.k.v/(r.k.v+c.accuracy**2);
  r.k.p=r.k.p.map((x,i)=>x+g*(z[i]-x)); r.k.v*=1-g;
  return r.k.p;
}
function fix({coords:c,timestamp:t}){
  if(!r)return;
  r.acc=c.accuracy; r.error='';
  if(c.accuracy>20)return;
  r.fix=Date.now();
  const p=smooth(c,t);
  dot?.setLatLng(p); map?.setView(p,17);
  if(!r.on)return;
  if(!r.last){r.last={p,t};r.path.push([p]);return}
  const d=metres(r.last.p,p);
  if(d<5||(c.speed!=null&&c.speed>=0&&c.speed<0.5))return;
  if(d/Math.max((t-r.last.t)/1000,1)<=8){r.dist+=d;r.path.at(-1).push(p)}else r.path.push([p]);
  r.last={p,t}; line?.setLatLngs(r.path);
}
async function awake(){try{lock=await navigator.wakeLock.request('screen')}catch{}}
document.addEventListener('visibilitychange',()=>{if(r&&!document.hidden)awake()});
function pace(){const a=r.recent[0],b=r.recent.at(-1);return a&&b.t-a.t>=12&&b.d-a.d>=15?(b.t-a.t)/(b.d-a.d)*1000:null}
function tick(el){
  if(r.on){
    const t=now(); r.recent=[...r.recent,{t,d:r.dist}].filter(x=>t-x.t<=20);
    let end=0,i=0; for(;i<r.s.steps.length;i++){end+=r.s.steps[i].secs;if(t<end)break}
    const s=r.s.steps[i];
    if(i!==r.i){r.i=i;r.alert=t;r.recent=[];say(s?s.name+(s.pace?'. Target '+spoken(s.pace)+' per kilometre':''):'Planned session complete.')}
    r.left=Math.max(0,end-t);
    if(r.dist>=(r.splits.length+1)*1000){const x=t-r.splitAt;r.splits.push(x);r.splitAt=t;say(`Kilometre ${r.splits.length}. ${spoken(x)}.`)}
    const p=pace(),g=s?.pace;
    if(g&&p&&t-r.alert>=25&&Date.now()-r.fix<5000){r.alert=t;say(p<g-12?'Faster than target. Ease back.':p>g+12?'Below target pace. Lift it if comfortable.':'On target. Hold this.')}
  }
  draw(el);
}
function draw(el){
  const p=pace(),s=r.s.steps[r.i];
  const gps=r.error||(Date.now()-r.fix>8000?'Waiting for good GPS':'GPS accurate to '+Math.round(r.acc)+' m');
  el.querySelector('#live').innerHTML=`<div class="stats"><div><b>${(r.dist/1000).toFixed(2)}</b><span>kilometres</span></div><div><b>${clock(now())}</b><span>time</span></div><div><b>${p?clock(p):'--'}</b><span>pace /km</span></div></div>
  <div class="card">${s?`<b>${s.name}</b>, ${clock(r.left||0)} left${s.pace?', target '+clock(s.pace):''}`:'Session complete'}<br>${gps}</div>`;
}
function draws(id){
  if(!window.L)return;
  map=L.map(id,{zoomControl:false}).setView([0,0],2);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(map);
  line=L.polyline([],{color:'#0F3D2E',weight:6}).addTo(map);
  dot=L.circleMarker([0,0],{radius:8,color:'#0F3D2E',fillColor:'#B6F23A',fillOpacity:1}).addTo(map);
}
export function start(el,s,done){
  r={s,dist:0,base:0,on:false,i:-1,alert:0,fix:0,acc:0,recent:[],splits:[],splitAt:0,path:[]};
  el.innerHTML=`<h1>${s.title}</h1><div id="map"></div><div id="live"></div><button class="main" id="go">Start</button><button id="end">Cancel</button>`;
  draws(el.querySelector('#map'));
  watch=navigator.geolocation.watchPosition(fix,e=>{if(r)r.error=e.code===1?'Location is blocked. Allow it in Settings.':'Searching for GPS'},{enableHighAccuracy:true,maximumAge:0});
  awake(); tick(el); timer=setInterval(()=>tick(el),1000);
  const stop=()=>{clearInterval(timer);navigator.geolocation.clearWatch(watch);lock?.release()};
  const go=el.querySelector('#go'),end=el.querySelector('#end');
  go.onclick=()=>{
    if(r.on){r.base=now();r.on=false;go.textContent='Resume'}
    else{say(r.base?'Resumed.':'Run started.');Object.assign(r,{on:true,since:Date.now(),last:null,recent:[]});go.textContent='Pause';end.textContent='Finish'}
  };
  end.onclick=()=>{
    if(!r.base&&!r.on){stop();map?.remove();r=null;return done()}
    r.base=now();r.on=false;stop();say('Workout complete.');
    el.innerHTML=`<h1>${km(r.dist)} in ${clock(r.base)}</h1><div id="map"></div><div class="card">Average ${r.dist>50?clock(r.base/r.dist*1000):'--'} /km${r.splits.map((x,i)=>`<br>Km ${i+1}: ${clock(x)}`).join('')}</div><p>How did it feel?</p><button data-f="easy">Comfortable</button><button data-f="ok">About right</button><button data-f="hard">Hard</button>`;
    map?.remove();draws(el.querySelector('#map'));
    if(map&&r.path.length){line.setLatLngs(r.path);map.fitBounds(line.getBounds(),{padding:[20,20]});dot.remove()}
    el.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{
      save('runs',[{date:Date.now(),dist:r.dist,time:r.base,title:s.title,feel:b.dataset.f,splits:r.splits,path:r.path},...load('runs',[])]);
      if(s.planned)feedback(b.dataset.f);map?.remove();r=null;done();
    });
  };
}
