export const load=(k,d)=>{try{return JSON.parse(localStorage.getItem('lp-'+k))??d}catch{return d}};
export const save=(k,v)=>{try{localStorage.setItem('lp-'+k,JSON.stringify(v))}catch{alert('Could not save on this phone.')}};
export const clock=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
export const say=t=>speechSynthesis.speak(new SpeechSynthesisUtterance(t));
export const km=m=>(m/1000).toFixed(2)+' km';
