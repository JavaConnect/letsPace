import {load,save,clock,km} from './store.js';
import {session} from './plan.js';
import {start,active} from './tracker.js';
const view=document.getElementById('view'),nav=document.getElementById('nav');
const card=h=>`<div class="card">${h}</div>`;
const moves={'Lower body':['Squats 3×10','Glute bridges 3×12','Calf raises 3×15','Reverse lunges 2×8 each'],
 'Upper body and core':['Incline push-ups 3×8','Plank 3×30s','Dead bug 3×8 each','Side plank 2×20s each']};
const pages={
 Home(){const p=load('profile'),s=session(),week=load('runs',[]).filter(r=>Date.now()-r.date<6048e5);
  view.innerHTML=`<h1>Hi ${p.name.replace(/</g,'&lt;')}</h1>${card(`<b>Next: ${s.title}</b><br>${s.why}`)}${card(`Last 7 days: ${week.length} of ${p.days} runs, ${km(week.reduce((a,r)=>a+r.dist,0))}`)}<button class="main">Start workout</button>`;
  view.querySelector('button').onclick=()=>show('Run')},
 Train(){view.innerHTML='<h1>Train</h1>'+card(`<b>${session().title}</b><br>`+session().steps.map(s=>`${s.name}, ${clock(s.secs)}`).join('<br>'))+
  '<p>Keep leg strength at least a day away from intervals and long runs.</p>'+Object.entries(moves).map(([n,m])=>card(`<b>${n}</b>`+m.map(x=>`<label><br><input type="checkbox">${x}</label>`).join('')+`<button data-n="${n}">Log session</button>`)).join('');
  view.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{save('strength',[...load('strength',[]),{date:Date.now(),name:b.dataset.n}]);b.textContent='Logged'})},
 Run(){const s=session();
  view.innerHTML=`<h1>Start run</h1>${card(`<b>${s.title}</b><br>${s.why}<br>Stop if you feel pain, dizziness or chest discomfort.`)}<button class="main" id="a">Start planned session</button><button id="b">Free run</button>`;
  const run=x=>start(view,x,()=>show('Progress'));
  view.querySelector('#a').onclick=()=>run({...s,planned:true});
  view.querySelector('#b').onclick=()=>run({title:'Free run',steps:[{name:'Run at your own pace',secs:36000}]})},
 Progress(){const runs=load('runs',[]),max=Math.max(1,...runs.map(r=>r.dist));
  view.innerHTML='<h1>Progress</h1>'+card(`Total ${km(runs.reduce((a,r)=>a+r.dist,0))}<br>Longest ${km(Math.max(0,...runs.map(r=>r.dist)))}<br>Strength sessions ${load('strength',[]).length}`)+
  runs.map(r=>card(`${new Date(r.date).toLocaleDateString()} ${r.title}<br>${km(r.dist)} in ${clock(r.time)}<div class="bar" style="width:${r.dist/max*100}%"></div>`)).join('')},
 Profile(){const p=load('profile',{name:'',fiveK:27,days:3,goal:'Improve 5K'});
  view.innerHTML=`<h1>Your profile</h1><label>Name<input id="name"></label><label>Recent 5K in minutes (estimate is fine)<input id="fiveK" type="number" min="14" max="60" value="${p.fiveK}"></label><label>Running days a week<select id="days"><option>2</option><option>3</option></select></label><label>Main goal<input id="goal"></label><button class="main" id="ok">Save</button><button id="x">Export my data</button><button id="del">Delete my data</button>`;
  const f=id=>view.querySelector('#'+id);f('name').value=p.name;f('goal').value=p.goal;f('days').value=p.days;
  f('ok').onclick=()=>{save('profile',{name:f('name').value||'runner',fiveK:Math.min(60,Math.max(14,+f('fiveK').value||27)),days:+f('days').value,goal:f('goal').value});show('Home')};
  f('x').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({profile:load('profile'),runs:load('runs',[]),strength:load('strength',[])})]));a.download='letspace.json';a.click()};
  f('del').onclick=()=>{if(confirm('Delete everything?')){['profile','runs','strength','level','done'].forEach(k=>localStorage.removeItem('lp-'+k));location.reload()}}}
};
function show(n){
 if(active())return;
 if(!load('profile'))n='Profile';
 pages[n]();nav.querySelectorAll('button').forEach(b=>b.className=b.textContent===n?'on':'');scrollTo(0,0);
}
nav.innerHTML=Object.keys(pages).map(n=>`<button>${n}</button>`).join('');
nav.onclick=e=>e.target.tagName==='BUTTON'&&show(e.target.textContent);
show('Home');
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
