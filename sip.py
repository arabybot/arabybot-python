"""A small telephone for the tests: calls, answers, is busy, or lets it ring. UDP only, no sound."""
import re, socket, sys, threading, time, uuid
IP = '127.0.0.1'
SDP = 'v=0\r\no=- 1 1 IN IP4 127.0.0.1\r\ns=-\r\nc=IN IP4 127.0.0.1\r\nt=0 0\r\nm=audio 40000 RTP/AVP 0\r\na=rtpmap:0 PCMU/8000\r\na=sendrecv\r\n'
def heads(m, n): return re.findall(r'(?im)^%s\s*:\s*(.*?)\r?$' % n, m.split('\r\n\r\n')[0])
def msg(first, hs, body=''):
    if body: hs = hs + ['Content-Type: application/sdp']
    return ('\r\n'.join([first] + hs + ['Content-Length: %d' % len(body)]) + '\r\n\r\n' + body).encode()
def phone(port, mode):
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s.bind((IP, port)); open_calls = {}
    def answer(m, a, code, text, tag=True, body=''):
        h = ['Via: ' + v for v in heads(m, 'Via')] + ['Record-Route: ' + v for v in heads(m, 'Record-Route')]
        h += ['From: ' + heads(m, 'From')[0], 'To: ' + heads(m, 'To')[0] + (';tag=p%d' % port if tag and 'tag=' not in heads(m, 'To')[0] else ''),
              'Call-ID: ' + heads(m, 'Call-ID')[0], 'CSeq: ' + heads(m, 'CSeq')[0], 'Contact: <sip:p@%s:%d>' % (IP, port)]
        s.sendto(msg('SIP/2.0 %d %s' % (code, text), h, body), a)
    while True:
        d, a = s.recvfrom(65535); m = d.decode(errors='replace'); w = m.split(' ')[0]
        if w == 'INVITE':
            answer(m, a, 180, 'Ringing'); time.sleep(.4)
            if mode == 'answer': answer(m, a, 200, 'OK', body=SDP)
            elif mode == 'busy': answer(m, a, 486, 'Busy Here')
            else: open_calls[heads(m, 'Call-ID')[0]] = (m, a)
        elif w == 'CANCEL':
            answer(m, a, 200, 'OK'); c = open_calls.pop(heads(m, 'Call-ID')[0], None)
            if c: answer(c[0], c[1], 487, 'Request Terminated')
        elif w in ('BYE', 'OPTIONS', 'INFO', 'NOTIFY'): answer(m, a, 200, 'OK')
def call(frm, to, port, cancel=None, hold=1, press=None, server=(IP, 5060)):
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s.bind((IP, port)); s.settimeout(.2)
    cid = uuid.uuid4().hex; base = ['Max-Forwards: 70', 'From: %s;tag=c1' % frm, 'Call-ID: ' + cid, 'Contact: <sip:c@%s:%d>' % (IP, port)]; uri = 'sip:%s@%s' % (to, server[0])
    via = lambda b: 'Via: SIP/2.0/UDP %s:%d;branch=z9hG4bK%s;rport' % (IP, port, b); b1 = uuid.uuid4().hex
    s.sendto(msg('INVITE %s SIP/2.0' % uri, [via(b1), 'To: <%s>' % uri, 'CSeq: 1 INVITE'] + base, SDP), server)
    t0 = time.time(); cancelled = False; seen = []
    while time.time() - t0 < 25:
        if cancel and not cancelled and time.time() - t0 > cancel:
            s.sendto(msg('CANCEL %s SIP/2.0' % uri, [via(b1), 'To: <%s>' % uri, 'CSeq: 1 CANCEL'] + base), server); cancelled = True
        try: m = s.recvfrom(65535)[0].decode(errors='replace')
        except socket.timeout: continue
        if not m.startswith('SIP/2.0') or 'INVITE' not in heads(m, 'CSeq')[0]: continue
        code = int(m.split()[1]); seen.append(code)
        if code < 200: continue
        if code >= 300:
            s.sendto(msg('ACK %s SIP/2.0' % uri, [via(b1), 'To: ' + heads(m, 'To')[0], 'CSeq: 1 ACK'] + base), server); break
        tgt = re.search(r'<([^>]+)>', heads(m, 'Contact')[0]).group(1); rr = ['Route: ' + r for v in reversed(heads(m, 'Record-Route')) for r in [v]]; to_h = 'To: ' + heads(m, 'To')[0]
        inside = lambda w, n, extra=[]: s.sendto(msg('%s %s SIP/2.0' % (w, tgt), [via(uuid.uuid4().hex)] + rr + [to_h, 'CSeq: %d %s' % (n, w)] + base + extra), server)
        inside('ACK', 1)
        if press:
            time.sleep(2); bd = 'Signal=%s\r\nDuration=160\r\n' % press
            s.sendto(('\r\n'.join(['INFO %s SIP/2.0' % tgt, via(uuid.uuid4().hex)] + rr + [to_h, 'CSeq: 2 INFO'] + base + ['Content-Type: application/dtmf-relay', 'Content-Length: %d' % len(bd)]) + '\r\n\r\n' + bd).encode(), server)
        time.sleep(hold); inside('BYE', 3); time.sleep(.3); break
    s.close(); time.sleep(2.2); return seen
def register(user, port, server=(IP, 5060)):
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s.bind((IP, 5999)); s.settimeout(3)
    u = 'sip:%s@%s' % (user, server[0])
    s.sendto(msg('REGISTER sip:%s SIP/2.0' % server[0], ['Via: SIP/2.0/UDP %s:5999;branch=z9hG4bK%s;rport' % (IP, uuid.uuid4().hex), 'Max-Forwards: 70', 'From: <%s>;tag=r' % u, 'To: <%s>' % u, 'Call-ID: ' + uuid.uuid4().hex, 'CSeq: 1 REGISTER', 'Contact: <sip:%s@%s:%d>' % (user, IP, port), 'Expires: 3600']), server)
    r = s.recvfrom(65535)[0].decode().split('\r\n')[0]; s.close(); return r
def phones(**k):
    for mode, port in k.items(): threading.Thread(target=phone, args=(port, mode), daemon=True).start()
    time.sleep(.3)
