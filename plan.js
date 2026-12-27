import {load,save} from './store.js';
// level rises only after comfortable sessions and drops after hard ones
export function session(){
  const p=load('profile'), level=load('level',0), n=load('done',0)%p.days;
  const race=p.fiveK*60/5, easy=race+100;
  const warm={name:'Warm up, walk briskly',secs:300}, cool={name:'Cool down, walk',secs:300};
  if(n===1){
    const reps=Math.min(4+level,8), work=[];
    for(let i=0;i<reps;i++) work.push({name:'Fast interval',secs:60,pace:race},{name:'Recover, walk or jog',secs:120});
    return {title:'Intervals',why:'Develop speed and running efficiency.',steps:[warm,...work,cool]};
  }
  const long=n===2, mins=Math.min((long?20:15)+level*2,long?45:30);
  return {title:long?'Long run':'Easy run',why:long?'Improve endurance.':'Develop aerobic endurance. Walk whenever you need to.',
    steps:[warm,{name:'Easy running',secs:mins*60,pace:easy+(long?10:0)},cool]};
}
export function feedback(f){
  const level=load('level',0);
  save('level',Math.max(0,level+(f==='easy'?1:f==='hard'?-1:0)));
  save('done',load('done',0)+1);
}
