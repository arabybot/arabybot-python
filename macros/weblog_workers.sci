function [workers, waits, delay] = weblog_workers(rate, service, share)
    // How many workers serve this many requests a second when at most this share of them may wait (Erlang C)
    if argn(2) < 3 then
        share = 0.01;
    end
    if rate < 0 | service < 0 | share <= 0 | share > 1 then
        error(msprintf(gettext("%s: Wrong value for input argument #%d: Must be in the interval [%s, %s].\n"), ..
            "weblog_workers", 3, "0", "1"));
    end
    load_now = rate * service; // workers that are busy on average
    workers = 0;
    waits = bool2s(load_now > 0);
    delay = 0;
    blocked = 1; // Erlang B: the share that would find every worker busy if nobody waited
    while waits > share
        workers = workers + 1;
        blocked = load_now * blocked / (workers + load_now * blocked);
        if workers > load_now then
            waits = workers * blocked / (workers - load_now * (1 - blocked));
            delay = waits * service / (workers - load_now);
        end
    end
endfunction
