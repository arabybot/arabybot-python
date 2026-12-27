import {parseCron,parseSeconds,splitSeconds,nextRunsWithSeconds} from './cron.ts';
import {writeFileSync} from 'node:fs';
let a=20261227; const r=()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}; const ri=(l,h)=>l+Math.floor(r()*(h-l+1)); const pick=x=>x[ri(0,x.length-1)];
const M=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'],D=['SUN','MON','TUE','WED','THU','FRI','SAT'];
const one=(lo,hi,names)=>{const x=ri(lo,hi);return names&&r()<.3?names[(x-lo)%names.length]:String(x)};
const part=(lo,hi,names)=>{const k=r(); if(k<.45)return one(lo,hi,names); if(k<.7){let x=ri(lo,hi),y=ri(lo,hi); if(x>y)[x,y]=[y,x]; return `${x}-${y}`+(r()<.3?`/${ri(1,5)}`:'')} return `*/${ri(2,Math.max(2,Math.floor((hi-lo)/2)))}`};
const field=(lo,hi,p,names)=>r()<p?'*':Array.from({length:r()<.8?1:ri(2,3)},()=>part(lo,hi,names)).join(',');
const from=new Date('2026-12-27T08:00:17Z'); const out=[];
for(let i=0;i<6000;i++){const f=[field(0,59,.1),field(0,23,.35),field(1,31,.6),field(1,12,.75,M),field(0,6,.6,D)]; if(r()<.5)f.unshift(field(0,59,.2)); const e=f.join(' '); const six=splitSeconds(e); const p=parseCron(six?six.rest:e); const s=six?parseSeconds(six.sec):[0]; if(!p.ok||!s){out.push(`${e}\tbad`);continue} out.push(`${e}\t${nextRunsWithSeconds(p.spec,s,from,6,true).map(d=>d.toISOString().slice(0,19)).join(',')}`)}
writeFileSync('cases.tsv',out.join('\n')+'\n'); console.log(out.length,out.filter(x=>x.endsWith('\tbad')).length,'bad',out.slice(0,6).join(' | '));
