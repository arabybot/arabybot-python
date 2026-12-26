Arabic Text for Scilab
======================

Files from Arab countries hold the same person several times: one name has many
spellings, and phone numbers are written with Arabic or Latin digits, with
spaces, with 0, 00 or +. These functions give both one form.

    --> names = ["أحمد علي"; "احمد على"; "أحْمَد  علي"; "منى حسن"];
    --> size(unique(names), "*")                   // 4
    --> size(unique(arabic_normalize(names)), "*") // 2

    --> arab_phone("٠١٠٠ ١٢٣ ٤٥٦٧", "EG")          // +201001234567

Install        --> atomsInstall("arabic_text")
Read more      --> help arabic_text
Try            --> exec demos/customers.dem.sce
Build          --> exec builder.sce ; exec loader.sce
Test           --> test_run("path/of/this/folder")
                   exec tests/shared_cases.sce

The functions are written in Scilab only. There is nothing to compile, and no
connection is needed. MIT license, see license.txt. The numbering plans come
from Google's libphonenumber (Apache License 2.0).

ArabyBot, https://arabybot.com, support@arabybot.com
