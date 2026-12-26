// Builds the toolbox: --> exec builder.sce
mode(-1);
lines(0);

function main_builder()
    TOOLBOX_NAME = "arabic_text";
    TOOLBOX_TITLE = "Arabic Text";
    toolbox_dir = get_absolute_file_path("builder.sce");

    tbx_builder_macros(toolbox_dir);
    tbx_builder_help(toolbox_dir);
    tbx_build_loader(toolbox_dir);
    tbx_build_cleaner(toolbox_dir);
endfunction

main_builder();
clear main_builder;
