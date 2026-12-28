import json,os,urllib.request,re,unicodedata,struct,gzip,random,sys
import tiktoken
from tokenizers import Tokenizer
O='../out/'
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'python-urllib'}),timeout=60).read()
T={}
for n in ('gpt2','cl100k_base','o200k_base'):
    e=tiktoken.get_encoding(n); T[n]=lambda s,e=e:e.encode(s,disallowed_special=())
for n,r in {'Llama 3.2':'unsloth/Llama-3.2-1B','Gemma 3':'unsloth/gemma-3-1b-it','Qwen3':'Qwen/Qwen3-8B','DeepSeek V3':'deepseek-ai/DeepSeek-V3','Mistral Nemo':'unsloth/Mistral-Nemo-Instruct-2407','gpt-oss':'openai/gpt-oss-20b','Phi-4':'microsoft/phi-4','Falcon3':'tiiuae/Falcon3-7B-Base','ALLaM':'ALLaM-AI/ALLaM-7B-Instruct-preview','Jais 2':'inceptionai/Jais-2-8B-Chat','Aya Expanse':'CohereLabs/aya-expanse-8b','Falcon-H1':'tiiuae/Falcon-H1-1.5B-Base','Kimi K2':'moonshotai/Kimi-K2-Instruct','XLM-R':'FacebookAI/xlm-roberta-base','mBERT':'google-bert/bert-base-multilingual-cased','AraBERT':'aubmindlab/bert-base-arabertv02'}.items():
    try:
        t=Tokenizer.from_pretrained(r); T[n]=lambda s,t=t:t.encode(s,add_special_tokens=False).ids; print('ok',n,r,t.get_vocab_size())
    except Exception as x: print('NO',n,r,str(x)[:110])
print('== UDHR'); U={}
for l in 'arb eng fra spa deu tur rus cmn_hans hin urd pes_1 heb swh ind jpn kor'.split():
    try:
        s=get(f'https://www.unicode.org/udhr/d/udhr_{l}.txt').decode('utf8'); s=s.split('---',1)[1].lstrip('-').strip(); s=re.sub(r'[ \t]+',' ',s); s=re.sub(r'\n\s*\n+','\n',s); U[l]=s; open(O+f'u_{l}.txt','w').write(s)
    except Exception as x: print('no',l,x)
res={}
for l,s in U.items():
    res[l]={'chars':len(s),'words':len(s.split()),'bytes':len(s.encode()),**{n:len(f(s)) for n,f in T.items()}}
print('lang chars words bytes '+' '.join(x.replace(' ','') for x in T))
for l,r in res.items(): print(l,*r.values())
e=res['eng']; print('ratio to English'); 
for l,r in res.items(): print(l,*[f"{r[n]/e[n]:.2f}" for n in T])
json.dump(res,open(O+'udhr.json','w'))
print('== pairs')
P=[('مرحبا، كيف حالك اليوم؟','Hello, how are you today?'),('أريد أن أحجز موعدًا غدًا','I want to book an appointment tomorrow'),('متى يصل طلبي؟','When will my order arrive?'),('شكرا جزيلا','Thank you very much'),('ما هي عاصمة مصر؟','What is the capital of Egypt?'),('القطة تجلس على السجادة','The cat sits on the mat'),('أحب القراءة والرياضيات','I love reading and mathematics'),('الذكاء الاصطناعي','artificial intelligence'),('عايز أعرف سعر التوصيل للإسكندرية','I want to know the delivery price to Alexandria'),('وسنكتبها','and we will write it')]
for a,b in P: print(a,'|',b,'|',{n:(len(f(a)),len(f(b))) for n,f in T.items() if n in('gpt2','cl100k_base','o200k_base','Gemma 3','Qwen3','Llama 3.2')})
print('== one word, many forms')
o=tiktoken.get_encoding('o200k_base'); c=tiktoken.get_encoding('cl100k_base')
def show(s):
    out=[]
    for e in (o,c):
        ids=e.encode(s); out.append(f"{len(ids)} "+' + '.join(e.decode_single_token_bytes(i).decode('utf8') if _ok(e.decode_single_token_bytes(i)) else e.decode_single_token_bytes(i).hex() for i in ids))
    print(repr(s),'| o200k',out[0],'| cl100k',out[1])
def _ok(b):
    try: b.decode('utf8'); return True
    except UnicodeDecodeError: return False
for s in ['كتاب','كِتَابٌ','كتـــاب','كتابنا','وكتابنا','وبكتابنا','الكتاب','والكتاب','مدرسة','المدرسة','مَدْرَسَةٌ','ومدرستهم','سيكتبونها','فسيكفيكهم','محمد','مُحَمَّد','ﷺ','ﷲ','الله','القاهرة','مرحبا','مرحبااااا','ازيك','عايز','شلونك','بدي','واش','هههههه','١٢٣٤','1234','2026','٢٠٢٦','؟','،','ﻛﺘﺎﺏ','پ','چ','گ','ڤ','ذكاء','اصطناعي','واتساب','إنستغرام','السلام عليكم','بسم الله الرحمن الرحيم','🙂','apple','strawberry','unbelievable','internationalization']: show(s)
print('== full diacritics on a sentence')
a='العلم في الصغر كالنقش على الحجر'; b='العِلْمُ فِي الصِّغَرِ كَالنَّقْشِ عَلَى الحَجَرِ'
for s in (a,b,a.replace('الع','العـ')): print(s,{n:len(f(s)) for n,f in T.items()})
print('== how many Arabic tokens are in the vocabulary')
for e in (o,c,tiktoken.get_encoding('gpt2')):
    v=[]; 
    for i in range(e.n_vocab):
        try: v.append(e.decode_single_token_bytes(i))
        except KeyError: pass
    ar=[x.decode() for x in v if _ok(x) and re.search('[\u0600-\u06ff]',x.decode())]; print(e.name,len(v),'arabic',len(ar),'longest',sorted(ar,key=len)[-12:], 'marks inside',sum(1 for x in ar if re.search('[\u064b-\u0652]',x)))
# browser file: rank order, one length byte (0 + 2 bytes for longer), then the bytes
v=[]; i=0
while True:
    try: v.append(o.decode_single_token_bytes(i)); i+=1
    except KeyError: break
raw=bytearray()
for x in v: raw+= (bytes([len(x)]) if len(x)<255 else b'\xff'+struct.pack('<H',len(x)))+x
open(O+'o200k.bin.gz','wb').write(gzip.compress(bytes(raw),9,mtime=0)); print('vocab',len(v),'raw',len(raw),'gz',os.path.getsize(O+'o200k.bin.gz'),'max len',max(map(len,v)),'pattern',o._pat_str)
# test vectors
random.seed(7); W=[w for s in U.values() for w in s.split()]; V=[]
V+=[a for p in P for a in p]+[a,b]+[s[:4000] for s in U.values()]
pool=list('ابتثجحخدذرزسشصضطظعغفقكلمنهويىةءآأإؤئًٌٍَُِّْـ،؟؛٠١٢٣٤٥٦٧٨٩پچگڤ 0123456789abcXYZ\'".,!?-_/\\\n\t\r  \u200f\u200e\u00a0\u200d\ufeff\u0085🙂👨‍👩‍👧éßñ中文한글')
for _ in range(1500): V.append(''.join(random.choice(pool) for _ in range(random.randint(1,60))))
for _ in range(800): V.append(random.choice(['',' ','\n']).join(random.sample(W,random.randint(1,12)))+random.choice(['',' ','  ','\n\n',"'s","'LL",' !']))
json.dump([[s,o.encode(s,disallowed_special=())] for s in V],open(O+'vec.json','w'),ensure_ascii=False); print('vectors',len(V))
