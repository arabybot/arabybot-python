function weblog_plot(visits, step)
    // Draws the requests of each interval, one line for each kind of answer
    if argn(2) < 2 then
        span = max(visits.time) - min(visits.time);
        steps = [1, 10, 60, 600, 3600, 86400];
        step = steps(min(find(span ./ steps <= 200)));
        if isempty(step) then
            step = 86400;
        end
    end
    start = weblog_rate(visits.time, step);
    kinds = [200, 300, 400, 500];
    names = ["2xx answered", "3xx moved", "4xx refused or not found", "5xx failed"];
    colors = [42 120 214; 138 138 133; 237 161 0; 208 59 59];
    f = gcf();
    drawlater();
    shown = [];
    top = 0;
    hours = (start - start(1)) / 3600;
    for i = 1:4
        these = visits.status >= kinds(i) & visits.status < kinds(i) + 100;
        if ~or(these) then
            continue
        end
        hits = zeros(start);
        [when, n] = weblog_rate(visits.time(these), step);
        hits((when - start(1)) / step + 1) = n;
        plot(hours, hits);
        line = gce().children;
        line.foreground = color(colors(i, 1), colors(i, 2), colors(i, 3));
        line.thickness = 2;
        shown = [shown, names(i)];
        top = max([top; hits]);
    end
    a = gca();
    a.data_bounds = [0, 0; max(hours($), step / 3600), max(1.08 * top, 1)];
    a.box = "off";
    a.grid = [-1, color(217, 217, 217)];
    legend(shown, "in_upper_left", %F);
    xtitle(msprintf("Requests per %s", %weblog_span(step)), ..
        msprintf("Hours since %s UTC", %weblog_date(start(1))), "");
    drawnow();
endfunction
