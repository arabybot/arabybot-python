function masked = weblog_mask(address)
    // Hides the end of the addresses: the last number of IPv4, all but three groups of IPv6
    masked = address;
    if isempty(address) then
        return
    end
    six = grep(address(:), ":");
    masked = strsubst(address, "/\.\d+$/", ".0", "r");
    for i = six
        groups = strsplit(strsubst(address(i), "/::.*$/", "", "r"), ":");
        masked(i) = strcat(groups(1:min(3, size(groups, "*"))), ":") + "::";
    end
endfunction
