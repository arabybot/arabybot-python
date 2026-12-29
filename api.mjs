import http from 'node:http'; import fs from 'node:fs';
let n=0;
http.createServer((q,s)=>{let b='';q.on('data',d=>b+=d);q.on('end',()=>{const m=JSON.parse(b||'{}');const bad=q.headers.authorization!=='Bearer abk_right';fs.appendFileSync('/tmp/api.log',JSON.stringify({url:q.url,ok:!bad,...m})+'\n');s.writeHead(bad?401:200,{'Content-Type':'application/json'}).end(JSON.stringify(bad?{success:false}:{success:true,id:++n}))})}).listen(9000);
