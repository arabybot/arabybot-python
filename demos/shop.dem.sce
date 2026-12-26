// One day of an invented shop. Something went wrong in the afternoon: what was it?
function demo_shop()
    visits = weblog_read(get_absolute_file_path("shop.dem.sce") + "access.log");
    bot = weblog_is_bot(visits.agent);
    mprintf("%d requests from %d addresses, %.0f%% of them from robots\n", ..
        size(visits.time, 1), size(unique(visits.address), 1), 100 * sum(bot) / size(bot, 1));

    failed = visits.status >= 500;
    [paths, hits] = weblog_top(visits.path(failed), 5);
    mprintf("\nPages that failed\n");
    mprintf("%6d  %s\n", hits, paths);

    [most, start] = weblog_peak(visits.time, 60);
    then_asked = visits.time >= start & visits.time < start + 60;
    [agents, hits] = weblog_top(visits.agent(then_asked), 1);
    mprintf("\nThe busiest minute had %d requests, %d of them from\n  %s\n", most, hits, agents);

    // Pages are made by PHP, files are not. Say that a page takes 0.8 seconds.
    page = is_page(visits.path);
    most = weblog_peak(visits.time(page), 60);
    [workers, waits] = weblog_workers(most / 60, 0.8);
    mprintf("\nThat minute had %d pages. With 0.8 s for a page it takes %d PHP workers\n", most, workers);
    mprintf("to keep the share of visitors who wait at %.1f%%.\n", 100 * waits);

    scf();
    weblog_plot(visits, 1800);
endfunction

function page = is_page(paths)
    // Every path that does not end with the name of a file
    page = emptystr(paths) == "";
    page(grep(paths, "/\.\w+$/", "r")) = %F;
endfunction

demo_shop();
clear demo_shop is_page;
