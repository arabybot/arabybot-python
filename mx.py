import asyncio
grey = {}
SAY = {"nobody": "550 5.1.1 The email account that you tried to reach does not exist.", "full": "452 4.2.2 The email account that you tried to reach is over quota",
       "listed": "554 5.7.1 Service unavailable; Client host [203.0.113.7] blocked using zen.spamhaus.org; https://check.spamhaus.org/",
       "relay": "554 5.7.1 Relay access denied", "group": "550 5.7.133 RESOLVER.RST.SenderNotAuthenticatedForGroup; authentication required"}
async def one(r, w):
    async def say(t): w.write((t + "\r\n").encode()); await w.drain()
    await say("220 mx.trial.example ESMTP")
    while (l := await r.readline()):
        c = l.decode().strip(); u = c.upper()
        if u.startswith(("EHLO", "HELO")): await say("250-mx.trial.example"); await say("250 SIZE 100000")
        elif u.startswith("RCPT"):
            who = c.split("<")[1].split("@")[0]
            if who == "grey" and not grey.get(who): grey[who] = 1; await say("450 4.2.0 Greylisted, try again later")
            else: await say(SAY.get(who, "250 2.1.5 OK"))
        elif u == "DATA":
            await say("354 go"); 
            while (await r.readline()).strip() != b".": pass
            await say("250 2.0.0 OK queued")
        elif u == "QUIT": await say("221 bye"); break
        else: await say("250 2.0.0 OK")
    w.close()
async def main():
    s = await asyncio.start_server(one, "127.0.0.1", 2525); await s.serve_forever()
asyncio.run(main())
