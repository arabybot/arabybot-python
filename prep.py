import shutil
p='fn/src/main.js'; t=open(p).read()
t=t.replace('https://app.arabybot.com','http://172.17.0.1:9999')
assert 'process.env.APPWRITE_FUNCTION_API_ENDPOINT' in t
t=t.replace('process.env.APPWRITE_FUNCTION_API_ENDPOINT',"'http://172.17.0.1/v1'")
open('fn/src/app.js','w').write(t); shutil.copy('../wrap.js' if False else 'wrap.js',p)
