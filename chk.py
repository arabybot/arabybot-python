import csv,sys,datetime as d,zoneinfo
zoneinfo.reset_tzpath([sys.argv[1]]); bad=0
def off(z,utc): return int(utc.astimezone(zoneinfo.ZoneInfo(z)).utcoffset().total_seconds())
for r in csv.DictReader(open('arab-clock-changes.csv',encoding='utf-8')):
    want=(1 if r['utc_offset_after'][0]=='+' else -1)*(int(r['utc_offset_after'][1:3])*3600+int(r['utc_offset_after'][4:6])*60)
    for z in r['time_zone'].split():
        day=d.datetime.fromisoformat(r['local_date']+'T'+(r['local_time_before'] or '03:00')+':00')
        # the change must happen at the UTC instant given by the wall clock before it
        found=None
        base=day.replace(tzinfo=d.timezone.utc)
        for m in range(-6*60,4*60):
            a=base+d.timedelta(minutes=m); b=a+d.timedelta(minutes=1)
            if off(z,a)!=off(z,b):
                wall=(b+d.timedelta(seconds=off(z,a))).strftime('%m-%d %H:%M'); found=(wall,off(z,a)/3600,off(z,b)/3600)
        ok=(found and found[2]*3600==want and (not r['local_time_before'] or found[0]==day.strftime('%m-%d %H:%M'))) or (not found and off(z,base+d.timedelta(hours=6))==want and r['local_date'] in('1981-10-17','1913-10-26'))
        if not ok: bad+=1
        print('ok ' if ok else 'DIFF',z,r['local_date'],r['local_time_before'],r['utc_offset_after'],found)
print('differences',bad)
