function log = weblog_read(file_name)
    // Reads an access log in the Common or the Combined Log Format, one column for each part of a line
    if type(file_name) <> 10 | size(file_name, "*") <> 1 then
        error(msprintf(gettext("%s: Wrong type for input argument #%d: string expected.\n"), "weblog_read", 1));
    end
    [fd, failed] = mopen(file_name, "rb");
    if failed <> 0 then
        error(msprintf(gettext("%s: Cannot open file %s.\n"), "weblog_read", file_name));
    end

    text = [];
    number = [];
    skipped = 0;
    rest = [];
    at_end = %F;
    while ~at_end
        // Pieces of 4 MB: a number of Scilab takes 8 bytes for each byte of the file
        piece = matrix(mget(4194304, "uc", fd), 1, -1);
        at_end = meof(fd) <> 0 | isempty(piece);
        bytes = [rest, piece];
        if at_end then
            if ~isempty(bytes) then
                if bytes($) <> 10 then
                    bytes($ + 1) = 10;
                end
            end
            rest = [];
        else
            last = find(bytes == 10);
            if isempty(last) then
                rest = bytes;
                continue
            end
            rest = bytes(last($) + 1:$);
            bytes = bytes(1:last($));
        end
        [columns, numbers, bad] = %weblog_lines(bytes);
        text = [text; columns];
        number = [number; numbers];
        skipped = skipped + bad;
    end
    mclose(fd);

    if isempty(number) then
        log = struct("address", [], "user", [], "time", [], "method", [], "path", [], "query", [], "status", [], ..
            "bytes", [], "referer", [], "agent", [], "skipped", skipped);
        return
    end
    log = struct();
    log.address = text(:, 1);
    log.user = text(:, 2);
    log.time = number(:, 1);
    log.method = text(:, 3);
    log.path = text(:, 4);
    log.query = text(:, 5);
    log.status = number(:, 2);
    log.bytes = number(:, 3);
    log.referer = text(:, 6);
    log.agent = text(:, 7);
    log.skipped = skipped;
endfunction
