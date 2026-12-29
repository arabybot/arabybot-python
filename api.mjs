// a stand-in for ArabyBot's two addresses: same keys, signature, answers. Codes are always 482913.
import http from 'node:http'; import { createHmac, randomUUID } from 'node:crypto'
const KEY='ab_otp_test', SECRET='sk_otp_test', SEND='abk_test', codes=new Map(), log=[]
const read=(q)=>new Promise(r=>{let b='';q.on('data',d=>b+=d);q.on('end',()=>r(b))})
http.createServer(async(q,a)=>{ const b=await read(q), j=(s,o)=>{log.push([q.url,b,s]);a.writeHead(s,{'content-type':'application/json'});a.end(JSON.stringify(o))}
  if(q.url==='/log') { a.end(JSON.stringify(log)); return }
  if(q.url==='/api/v1/messages/template'){ if(q.headers.authorization!=='Bearer '+SEND) return j(401,{success:false,error_code:'INVALID_KEY'}); return j(200,{success:true,id:1,message_id:'wamid.x',status:'accepted',to:JSON.parse(b).to}) }
  if(q.headers['x-public-key']!==KEY) return j(401,{success:false,error_code:'invalid_key'})
  if(q.headers['x-signature']!=='sha256='+createHmac('sha256',SECRET).update(b).digest('hex')) return j(401,{success:false,error_code:'bad_signature'})
  const f=JSON.parse(b)
  if(q.url==='/wa_otp_api/send'){ if(!/^\+?[1-9]\d{7,14}$/.test(f.phone)) return j(422,{success:false,error_code:'invalid_phone'}); if(f.phone.endsWith('551111')) return j(402,{success:false,error_code:'insufficient_balance'}); if(f.phone.endsWith('0000')) return j(429,{success:false,error_code:'cooldown',retry_after:42}); const id=randomUUID(); codes.set(id,{phone:f.phone,tries:0}); return j(200,{success:true,request_id:id,expires_in:300}) }
  if(q.url==='/wa_otp_api/verify'){ const c=codes.get(f.request_id); if(!c) return j(404,{success:false,error_code:'not_found'}); if(c.done) return j(410,{success:false,error_code:'already_resolved'}); if(++c.tries>5) return j(429,{success:false,error_code:'too_many_attempts'}); if(f.code!=='482913') return j(401,{success:false,error_code:'invalid_code',attempts_remaining:5-c.tries}); c.done=true; return j(200,{success:true,request_id:f.request_id,phone:c.phone,verified_at:new Date().toISOString()}) }
  j(404,{success:false,error_code:'no'}) }).listen(9999,'0.0.0.0')
