p='/home/arabyhost/platform/opensource/octave-weblog/inst/weblog_read.m'
t=open(p).read(); a='good = cellfun (@(s) isstruct (s) && isfield (s, "address") ...\n                       && ! isempty (s.address), names);'
assert t.count(a)==1
open(p,'w').write(t.replace(a,'good = cellfun (@(s) isstruct (s) && numel (s) == 1 ...\n                       && isfield (s, "address") && ! isempty (s.address), names);')); print('ok')
