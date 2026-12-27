# The R code against the Python code that learned the costs (data-raw/model.py), pair by pair.
library(arabicnames)
ref <- read.csv("reference.csv", encoding = "UTF-8", colClasses = c(rep("character", 4), "numeric"))
stopifnot(nrow(ref) == 500)
off <- which(name_sounds(ref$x) != ref$sounds_x | name_sounds(ref$y) != ref$sounds_y)
if (length(off)) { print(cbind(ref[off, ], name_sounds(ref$x[off]), name_sounds(ref$y[off]))); stop("sounds differ") }
got <- arabicnames:::word_similarity(seq_len(500), 500 + seq_len(500), c(ref$x, ref$y), name_sounds(c(ref$x, ref$y)), arabicnames:::is_arabic(c(ref$x, ref$y)))
bad <- which(abs(got - ref$similarity) > 0.0002 & ref$sounds_x != ref$sounds_y)
if (length(bad)) { print(cbind(ref[bad, ], got[bad])); stop("similarities differ") }
