# arabicnames

An R package that tells whether two spellings stand for the same Arabic name: *Mohamed* and *Muhammad*, *Abderrahmane* and
*Abdul Rahman*, محمد صلاح and *Mohammed Salah*.

```r
library(arabicnames)

compare_names("Mohamed", c("Muhammad", "Mohammed", "Mahmoud", "Ahmed"))
same_name("Youssef Chahine", "Yusuf Shahin")

found <- match_names(clinic$name, registry$name)
cbind(clinic, id = registry$id[found$row])

latin_spellings("محمد", country = "ma")
```

It needs R 4.1 or newer and no other package. The vignette, `vignette("matching", package = "arabicnames")`, shows how to join
two lists and how well the matching works on names it has not seen.

The spellings of 4,175 Arabic names in 19 countries are included as `name_spellings`. They were counted in Wikidata; the page
[Arabic names in English](https://arabybot.com/tools/arabic-name-in-english) says how, and looks up single names without R.

`data-raw/` holds the CSV, the script that turns it into the data set, and `model.py`, which learns the costs of the edit
distance, tests them and writes `R/costs.R`.

MIT licence. By [ArabyBot](https://arabybot.com/?lang=en).
