# The rules here are the rules of data-raw/model.py, line by line; tests/reference.R holds the two together.

sub1 <- function(pattern, replacement, x) sub(pattern, replacement, x, perl = TRUE)
suball <- function(pattern, replacement, x) gsub(pattern, replacement, x, perl = TRUE)
has <- function(pattern, x) grepl(pattern, x, perl = TRUE)
squeeze <- function(x) suball("(.)\\1+", "\\1", x)
consonants <- function(x) suball("[aeiouy]", "", x)

is_arabic <- function(x) has("[\u0621-\u064a\u0671-\u06d3]", x)

fold <- function(x) {
  x <- chartr(marked, plain, enc2utf8(x))
  x <- tolower(gsub("\u00df", "ss", x, fixed = TRUE))
  suball("[\u0300-\u036f]", "", x)
}

article <- "^(al|el|ul|as|es|ar|er|an|en|at|et|ad|ed|az|ez|ash|esh|ach|ech) (?=[a-z]{2})"
aliases <- c(mhd = "mohamad", mohd = "mohamad", mhmd = "mohamad", muhd = "mohamad")
pairs_of_letters <- c(sch = "S", tch = "C", sh = "S", ch = "c", kh = "x", gh = "G", dj = "j", th = "T", dh = "D",
  ph = "f", ck = "k", cq = "k", ou = "u", oo = "u", ee = "i", ei = "E", ai = "E", ay = "E", ey = "E", au = "O",
  aw = "O", ow = "O")

letters_to_sounds <- function(x) {
  soft <- !grepl("ch", x, fixed = TRUE)
  x[soft] <- suball("c(?=[eiy])", "s", x[soft])
  x <- sub1("^ou(?=[aei])", "w", x)
  x <- suball("(?<=[^ou])ou(?=[aei])", "w", x)
  x <- suball("gu(?=[aei])", "g", x)
  for (from in names(pairs_of_letters)) x <- gsub(from, pairs_of_letters[[from]], x, fixed = TRUE)
  x <- chartr("p", "b", squeeze(x))
  x <- suball("i(?=[auo])", "y", x)
  x <- suball("(?<=[aeiouEO])y(?=[aeiou])", "Y", x)
  x <- sub1("^y(?=[aeiou])", "Y", x)
  x <- chartr("yY", "iy", x)
  long <- nchar(x) > 3
  x[long] <- sub1("(?<=[^u])[he]$", "", x[long])
  squeeze(x)
}

latin_sounds <- function(x) {
  x <- suball("[^a-z ]", "", suball("[-_.]", " ", fold(x)))
  x <- sub1("^ | $", "", suball(" +", " ", x))
  x <- gsub(" ", "", sub1(article, "", x), fixed = TRUE)
  short <- match(x, names(aliases))
  x[!is.na(short)] <- aliases[short[!is.na(short)]]
  todo <- rep(TRUE, length(x))
  out <- x

  god <- has("^abd[aeiou]*l+[ae]*h?$", x)
  out[god] <- "abdala"
  todo[god] <- FALSE

  servant <- "^abd[aeiou]*(l|([dnrstz])(?=\\2))(?=[a-z]{3})"
  is_servant <- todo & has(servant, x)
  out[is_servant] <- paste0("abd", letters_to_sounds(sub1(servant, "", x[is_servant])))
  todo[is_servant] <- FALSE

  joined <- todo & has("^[ae]l[a-z]{4}", x) & nchar(consonants(substring(x, 3))) >= 2
  assimilated <- todo & !joined & has("^e([dnrstz])\\1[a-z]{2}", x) & !has("^ezz[ae]*l?d", x)
  x[joined | assimilated] <- substring(x[joined | assimilated], 3)

  faith <- "^([a-z]{2,}?)[aeiou]*l?d+(i|ee|ei|y)ne?$"
  first <- ifelse(todo & has(faith, x), sub1(faith, "\\1", x), "")
  of_faith <- nchar(consonants(first)) >= 1
  out[of_faith] <- paste0(letters_to_sounds(first[of_faith]), "din")
  todo[of_faith] <- FALSE

  out[todo] <- letters_to_sounds(x[todo])
  out
}

arabic_from <- paste0("\u0627\u0628\u062a\u062b\u062c\u062d\u062e\u062f\u0630\u0631\u0632\u0633\u0634\u0635\u0636\u0637",
  "\u0638\u0639\u063a\u0641\u0642\u0643\u0644\u0645\u0646\u0647\u0648\u064a\u0629\u06af\u067e\u0686\u06a4\u0698")
arabic_to <- "abtTjhxdDrzsSsDtDAGfqklmnhwyhgbcvj"

plain_arabic <- function(x) {
  x <- suball("[\u064b-\u065f\u0670\u0640]", "", enc2utf8(x))
  x <- chartr("\u0623\u0625\u0622\u0671\u0649\u0626\u0624\u06cc\u06a9", "\u0627\u0627\u0627\u0627\u064a\u064a\u0648\u064a\u0643", x)
  suball("[\u0621 _.-]", "", x)
}

arabic_sounds <- function(x) {
  x <- suball("[\u064b-\u065f\u0670\u0640]", "", enc2utf8(x))
  x <- plain_arabic(sub1("\u0649$", "\u0627", x))
  god <- has("^\u0639\u0628\u062f\u0627\u0644\u0644[\u0627\u0647]*$", x)
  servant <- !god & has("^\u0639\u0628\u062f\u0627\u0644.", x)
  x[servant] <- paste0("\u0639\u0628\u062f", substring(x[servant], 6))
  rest <- !god & !servant
  x[rest] <- sub1("^\u0627\u0644(?=..)", "", x[rest])
  long <- nchar(x) > 5
  x[long] <- sub1("(\u0627?\u0644)?\u062f\u064a\u0646$", "\u062f\u064a\u0646", x[long])
  x <- sub1("\u0629$", "", x)
  x <- chartr(arabic_from, arabic_to, x)
  x <- suball("[^A-Za-z]", "", x)
  x <- ifelse(startsWith(x, "Abd") & nchar(x) > 5, paste0("abd", substring(x, 4)), x)
  x[god] <- "abdala"
  x
}

name_sounds <- function(x) {
  x <- as.character(x)
  out <- rep(NA_character_, length(x))
  ok <- !is.na(x)
  a <- ok & is_arabic(x)
  l <- ok & !a
  if (any(a)) out[a] <- arabic_sounds(x[a])
  if (any(l)) out[l] <- latin_sounds(x[l])
  out
}
