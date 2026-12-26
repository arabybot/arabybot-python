function subdemolist = demo_gateway()
    path = get_absolute_file_path("weblog.dem.gateway.sce");
    subdemolist = ["One day of a small shop", path + "shop.dem.sce"];
endfunction

subdemolist = demo_gateway();
clear demo_gateway;
