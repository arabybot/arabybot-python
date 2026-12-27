set terminal pngcairo size 800,500 font 'IBM Plex Sans Arabic,13'
set output 'a6.png'
set multiplot layout 2,2
set title 'المساحة 120 م^2 لكل طابق'; plot x notitle
set title 'المساحة 120 م² لكل طابق'; plot x notitle
set title 'ملف my_data_file جاهز'; plot x notitle
set title 'ملف my_data_file جاهز' noenhanced; plot x notitle
unset multiplot
