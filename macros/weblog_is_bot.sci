function answer = weblog_is_bot(agent)
    // Whether the program that asked says that it is a robot
    answer = ones(size(agent, 1), size(agent, 2)) == 0;
    if isempty(agent) then
        return
    end
    pattern = "/bot\b|bot[\/_-]|crawl|spider|slurp|mediapartners|facebookexternalhit|facebookcatalog|" + ..
        "headlesschrome|lighthouse|monitor|uptime|curl\/|wget\/|python-|java\/|go-http-client|okhttp|" + ..
        "axios\/|node-fetch|libwww|scrapy|feedfetcher|validator/i";
    answer(grep(agent(:), pattern, "r")) = %T;
endfunction
