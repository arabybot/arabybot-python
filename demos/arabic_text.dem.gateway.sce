function subdemolist = demo_gateway()
    path = get_absolute_file_path("arabic_text.dem.gateway.sce");
    subdemolist = ["A list of customers", path + "customers.dem.sce"];
endfunction

subdemolist = demo_gateway();
clear demo_gateway;
