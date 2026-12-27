// Random expressions with our answers, for the comparison with the real libraries.
import {writeFileSync} from 'node:fs';
import {parseQuartz,nextQuartz,elsewhere,fromUnix} from './quartz.ts'; import {parseCron,nextRuns} from './cron.ts';
let seed=20261227; const rnd=()=>{seed=(seed+0x6D2B79F5)|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}; const ri=(a,b)=>a+Math.floor(rnd()*(b-a+1)); const pick=a=>a[ri(0,a.length-1)];
const D=[[0,59],[0,59],[0,23],[1,31],[1,12],[1,7],[2026,2045]]; const MON='JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' '),DAY='SUN MON TUE WED THU FRI SAT'.split(' ');
function part(i){const [a,b]=D[i]; const v=()=>ri(a,b); const k=rnd();
 if(k<.35) return String(v()); if(k<.45&&i==4) return pick(MON); if(k<.5&&i==5) return pick(DAY);
 if(k<.62){let x=v(),y=v(); if(i==6&&x>y)[x,y]=[y,x]; return `${x}-${y}`}
 if(k<.67&&(i==4||i==5)){const n=i==4?MON:DAY; return `${pick(n)}-${pick(n)}`}
 const st=ri(1,i==6?5:b); if(k<.78) return `${v()}/${st}`; if(k<.86) return `*/${st}`; if(k<.88) return `/${st}`; if(k<.94){let x=v(),y=v(); if(x>y&&i==6)[x,y]=[y,x]; return `${x}-${y}/${st}`} return '*'}
const field=i=>rnd()<.25?'*':Array.from({length:rnd()<.75?1:ri(2,4)},()=>{let p;do p=part(i);while(p==='*');return p}).join(',');
const domR=()=>pick(['L','LW','L-'+ri(1,30),'L-'+ri(1,28)+'W',ri(1,31)+'W',ri(1,28)+'W']); const dowR=()=>pick(['L',ri(1,7)+'L',pick(DAY)+'L',ri(1,7)+'#'+ri(1,5),pick(DAY)+'#'+ri(1,5)]);
function one(){const s=rnd()<.6?'0':field(0),m=field(1),h=field(2),mo=rnd()<.6?'*':field(4); let d,w; if(rnd()<.5){d=rnd()<.4?domR():field(3);w='?'}else{d='?';w=rnd()<.4?dowR():field(5)} const y=rnd()<.75?'':' '+(rnd()<.3?'*':field(6)); return `${s} ${m} ${h} ${d} ${mo} ${w}${y}`}
const breakIt=e=>{const f=e.split(' '),i=ri(0,f.length-1); f[i]=pick(['60','24','32','0','13','8','?','*','L','W','LW','X','FOO','5#6','6#0','1,L','15W,16','MON','JAN','-1','5-','1970','2100','99/3','5/99','*/0','MON-FRI/2','#','5L','L-31','32W','JANX','1--3','',',5','5,']); return f.filter((x,j)=>x!==''||j!==i).join(' ')};
const from=new Date('2026-12-27T07:00:00Z'); const END=Date.parse('2066-12-31T23:59:59Z')/1000; const ep=a=>a.map(d=>d.getTime()/1000).filter(x=>x<=END).join(','); const seen=new Set(),out=[],sp=[];
while(seen.size<40000){let e=one(); if(seen.size%4===0) e=breakIt(e); if(seen.has(e)) continue; seen.add(e); const p=parseQuartz(e); const t=p.ok?ep(nextQuartz(p.spec,from,8,true)):''; out.push(`${e}\t${p.ok?'ok':p.problem}\t${t}`); if(p.ok){const o=elsewhere(p.spec); if(o.spring) sp.push(`${o.spring}\t${t}\t${e}`)}}
writeFileSync('cases.tsv',out.join('\n')+'\n'); writeFileSync('spring.tsv',sp.join('\n')+'\n');
// Unix both ways, against our five-field reader (runs until 2030, where a year has no say)
let none=0,n=0,badU=0,back=0,badB=0; for(const l of out){const [e,ok]=l.split('\t'); if(ok!=='ok') continue; const p=parseQuartz(e).spec, u=elsewhere(p).unix; if(u===null) continue; const c=parseCron(u); n++; if(!c.ok||ep(nextRuns(c.spec,from,8,true))!==ep(nextQuartz(p,from,8,true).filter((d,i,a)=>true))){ const A=c.ok?ep(nextRuns(c.spec,from,8,true)):'refused',B=ep(nextQuartz(p,from,8,true)); if(!B.startsWith(A)||!A){badU++; if(badU<9) console.log('UNIX',e,'→',u,A.slice(0,60),'|',B.slice(0,60))}}}
const uf=[[0,59],[0,23],[1,31],[1,12],[0,6]]; const up=i=>{const [a,b]=uf[i]; const k=rnd(); if(k<.35) return '*'; if(k<.65) return String(ri(a,b)); if(k<.8){let x=ri(a,b),y=ri(a,b); if(x>y)[x,y]=[y,x]; return `${x}-${y}`} if(k<.9) return `*/${ri(1,Math.min(20,b))}`; return `${ri(a,b)},${ri(a,b)}`};
for(let i=0;i<8000;i++){const e=[0,1,2,3,4].map(up).join(' '); const c=parseCron(e); if(!c.ok||!('spec' in c)) continue; back++; const qs=fromUnix(c.spec.fields,c.spec.sets,c.spec.domStar,c.spec.dowStar); const ps=qs.map(parseQuartz); const B=nextRuns(c.spec,from,8,true).map(Number); if(!qs.length){none++;continue} const A=ps.every(p=>p.ok)?[...new Set(ps.flatMap(p=>nextQuartz(p.spec,from,8,true).map(Number)))].sort((a,b)=>a-b).slice(0,B.length):[]; if(String(A)!==String(B)){badB++; if(badB<9) console.log('BACK',e,'→',qs,ps.map(p=>p.ok),A[0],B[0])}}
console.log("no Quartz form",none);console.log('cases',out.length,'ok',out.filter(l=>l.includes('\tok\t')).length,'spring',sp.length,'| to unix',n,'wrong',badU,'| from unix',back,'wrong',badB);
