import sys; sys.path.insert(0, '/t')
from sip import *; from check import *
phones(answer=5071, busy=5072, ring=5073)
T = '201001234567'; S = 'missed_call_staff'
for u, p in (('101', 5071), ('102', 5072), ('103', 5073), ('104', 5072)): is_('register ' + u, register(u, p), 'SIP/2.0 200 OK')
def one(what, frm, to, want, **k):
    n = len(got()); seen = call(frm, to, 5080, **k); is_('%s  %s' % (what, seen), new(n), want)
one('answered: silence', '<sip:01001230001@127.0.0.1>', '101', [])
one('busy', '<sip:01001230002@127.0.0.1>', '102', [(T, S, ['01001230002', '102'], True)])
one('the caller gives up', '<sip:+201001230003@127.0.0.1>', '103', [(T, S, ['+201001230003', '103'], True)], cancel=1.5)
one('same caller again: silence', '<sip:+201001230003@127.0.0.1>', '103', [], cancel=1.5)
one('nobody picks up', '<sip:0223456789@127.0.0.1>', '103', [(T, S, ['0223456789', '103'], True)])
one('no caller number', '"Anonymous" <sip:anonymous@127.0.0.1>', '102', [(T, S, ['hidden number', '102'], True)])
one('a user without a WhatsApp number: silence', '<sip:01001230004@127.0.0.1>', '104', [])
one('quotes in the caller', '<sip:0100%22,%22x@127.0.0.1>', '102', [(T, S, ['010022', '102'], True)])
end()
