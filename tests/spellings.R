library(arabicnames)
mohamed <- "\u0645\u062d\u0645\u062f"
stopifnot(identical(dim(name_spellings), c(8621L, 23L)), length(unique(name_spellings$arabic)) == 4175, !anyNA(name_spellings))
a <- latin_spellings(mohamed)
stopifnot(a$latin[1] == "Mohamed", a$people[1] == 2070, abs(sum(a$share) - 1) < 0.02, !is.unsorted(rev(a$people)))
stopifnot(latin_spellings("\u0645\u064f\u062d\u064e\u0645\u064e\u0651\u062f")$people[1] == 2070)
stopifnot(latin_spellings(mohamed, "jo")$latin[1] == "Mohammad", latin_spellings(mohamed, c("ma", "dz"))$people[1] == 699)
stopifnot(arabic_spellings("mohamed")$arabic[1] == mohamed, nrow(arabic_spellings("Zzzz")) == 0, nrow(latin_spellings("\u0632\u0632\u0632")) == 0)
stopifnot(inherits(try(latin_spellings(mohamed, "de"), silent = TRUE), "try-error"))
