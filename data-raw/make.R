# Rscript data-raw/make.R, from the package's folder: the CSV as a compressed data set
name_spellings <- read.csv("data-raw/arabic-name-spellings.csv", encoding = "UTF-8", fileEncoding = "UTF-8-BOM", stringsAsFactors = FALSE)
for (column in c("arabic", "latin")) name_spellings[[column]] <- enc2utf8(name_spellings[[column]])
for (column in names(name_spellings)[-(1:2)]) name_spellings[[column]] <- as.integer(name_spellings[[column]])
save(name_spellings, file = "data/name_spellings.rda", compress = "xz", version = 2)
