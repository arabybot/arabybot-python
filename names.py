import os,sys,unicodedata as U
for d in sys.argv[1:]:
    for r,_,fs in os.walk(os.fsencode(d)):
        for f in sorted(fs):
            t=f.decode('utf8','replace'); k='NFC' if U.normalize('NFC',t)==t else 'split'; k='same' if U.normalize('NFC',t)==U.normalize('NFD',t) else k
            print(f'  {k:6}',t,' '.join(f'{ord(c):04X}' for c in t if ord(c)>127))
