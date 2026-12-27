glue_latin <- function(x) {
  x <- suball("[^a-z ]", "", suball("[-_.,;/]", " ", fold(x)))
  x <- paste0(" ", suball(" +", " ", x), " ")
  x <- suball(" (bin|ibn|ben|bint|bent|ould|wuld)(?= )", "", x)
  x <- suball(" (abd[aeiou]*[lrsnzdt]?) ((?:al|el|ul|ar|er|as|es|an|en|ad|ed|at|et|az|ez|ash|esh|ach|ech) )?(?=[a-z])", " \\1_\\2", x)
  x <- suball("(?<=[a-z]) (al|el|ad|ed|ud|ul|il) ?(din|deen|dine|dyn) ", "_\\1_\\2 ", x)
  x <- suball("(?<=[a-z]) ([aeu](?:l|d)d(?:in|een|ine)) ", "_\\1 ", x)
  x <- suball(" (al|el|ul|as(?= s)|es(?= s)|ar(?= r)|er(?= r)|an(?= n)|en(?= n)|ad(?= d)|ed(?= d)|at(?= t)|et(?= t)|az(?= z)|ez(?= z)|ash(?= sh)|esh(?= sh)|ech(?= ch)|ach(?= ch)) (?=[a-z]{2})", " \\1_", x)
  x <- suball(" (abu|abou|abo|bu|bou|umm|oum|um|om) (?=[a-z])", " \\1_", x)
  suball("^ +| +$", "", suball("_ ", "_", x))
}

glue_arabic <- function(x) {
  x <- suball("[\u064b-\u065f\u0670\u0640]", "", enc2utf8(x))
  x <- paste0(" ", suball("[ _.,\u060c-]+", " ", x), " ")
  x <- suball(" (\u0628\u0646|\u0627\u0628\u0646|\u0628\u0646\u062a|\u0648\u0644\u062f)(?= )", "", x)
  x <- suball(" (\u0639\u0628\u062f|\u0623\u0628\u0648|\u0627\u0628\u0648|\u0623\u0628\u064a|\u0627\u0628\u064a|\u0623\u0645|\u0627\u0645|\u0622\u0644) (?=.)", " \\1_", x)
  x <- suball("(?<=[^ ]) (?=\u0627\u0644\u062f\u064a\u0646 )", "_", x)
  suball("^ +| +$", "", x)
}

# The words of each name, with "Abd al-Rahman" and "Salah El Din" as one word each.
name_words <- function(x) {
  a <- is_arabic(x)
  x[a] <- glue_arabic(x[a])
  x[!a] <- glue_latin(x[!a])
  strsplit(x, " +")
}

# For pairs of names: the words of the shorter one, in their order, each against the best word of the longer one.
score_pairs <- function(wx, wy, i, j, whole) {
  words <- unique(c(unlist(wx), unlist(wy)))
  if (!length(words)) return(rep(0, length(i)))
  sounds <- name_sounds(words)
  arabic <- is_arabic(words)
  grid <- function(w) {
    n <- lengths(w)
    m <- matrix(0L, length(w), max(1L, n))
    m[cbind(rep(seq_along(w), n), sequence(n))] <- match(unlist(w), words)
    m
  }
  gx <- grid(wx)[i, , drop = FALSE]
  gy <- grid(wy)[j, , drop = FALSE]
  nx <- lengths(wx)[i]
  ny <- lengths(wy)[j]
  wide <- max(ncol(gx), ncol(gy))
  pad <- function(m) cbind(m, matrix(0L, nrow(m), wide - ncol(m)))
  gx <- pad(gx)
  gy <- pad(gy)
  turn <- nx > ny
  a <- gx
  a[turn, ] <- gy[turn, ]
  b <- gy
  b[turn, ] <- gx[turn, ]
  na <- pmin(nx, ny)
  nb <- pmax(nx, ny)

  # each pair of words is compared once
  size <- length(words) + 1
  cells <- vector("list", wide * wide)
  for (r in seq_len(wide)) for (s in r:wide) cells[[(r - 1L) * wide + s]] <- ifelse(a[, r] > 0L & b[, s] > 0L, a[, r] * size + b[, s], NA)
  key <- unique(unlist(cells))
  key <- key[!is.na(key)]
  value <- word_similarity(key %/% size, key %% size, words, sounds, arabic)

  best <- matrix(0, length(i), wide + 1L)
  out <- rep(-Inf, length(i))
  for (r in seq_len(wide)) {
    before <- best
    best[] <- -Inf
    for (s in seq_len(wide)) {
      here <- if (s >= r) log(value[match(cells[[(r - 1L) * wide + s]], key)]) else rep(-Inf, length(i))
      here[is.na(here)] <- -Inf
      best[, s + 1L] <- pmax(best[, s], before[, s] + here)
    }
    ends <- na == r
    out[ends] <- best[cbind(which(ends), nb[ends] + 1L)] / r
  }
  out <- exp(out)
  if (whole) out[nx != ny] <- 0
  out
}

word_similarity <- function(i, j, words, sounds, arabic) {
  out <- numeric(length(i))
  same <- sounds[i] == sounds[j] & sounds[i] != ""
  out[same] <- 1
  todo <- which(!same & sounds[i] != "" & sounds[j] != "")
  cross <- arabic[i] != arabic[j]
  for (kind in c("latin", "cross")) {
    part <- todo[cross[todo] == (kind == "cross")]
    for (piece in split(part, ceiling(seq_along(part) / 50000))) {
      a <- ifelse(kind == "latin" | arabic[i[piece]], sounds[i[piece]], sounds[j[piece]])
      b <- ifelse(kind == "latin" | arabic[i[piece]], sounds[j[piece]], sounds[i[piece]])
      out[piece] <- sound_similarity(a, b, kind)
    }
  }
  pmax(out, 1e-6)
}

compare_names <- function(x, y, whole = FALSE) {
  x <- as.character(x)
  y <- as.character(y)
  n <- if (length(x) && length(y)) max(length(x), length(y)) else 0L
  if (n %% max(1L, length(x)) || n %% max(1L, length(y))) stop("'x' and 'y' must have the same length, or one of them length 1")
  x <- rep_len(x, n)
  y <- rep_len(y, n)
  out <- rep(NA_real_, n)
  ok <- which(!is.na(x) & !is.na(y))
  if (!length(ok)) return(out)
  ux <- unique(x[ok])
  uy <- unique(y[ok])
  wx <- name_words(ux)
  wy <- name_words(uy)
  out[ok] <- score_pairs(wx, wy, match(x[ok], ux), match(y[ok], uy), whole)
  out
}

same_name <- function(x, y, threshold = 0.5, whole = FALSE) compare_names(x, y, whole = whole) >= threshold

match_names <- function(x, table, threshold = 0.5, whole = FALSE) {
  x <- as.character(x)
  table <- as.character(table)
  found <- rep(NA_integer_, length(x))
  score <- rep(NA_real_, length(x))
  ux <- unique(x[!is.na(x)])
  ut <- unique(table[!is.na(table)])
  if (length(ux) && length(ut)) {
    wx <- name_words(ux)
    wt <- name_words(ut)
    step <- max(1L, floor(200000 / length(ut)))
    for (part in split(seq_along(ux), ceiling(seq_along(ux) / step))) {
      s <- score_pairs(wx[part], wt, rep(seq_along(part), each = length(ut)), rep(seq_along(ut), length(part)), whole)
      s <- matrix(s, nrow = length(ut))
      best <- max.col(t(s), ties.method = "first")
      top <- s[cbind(best, seq_along(part))]
      keep <- top >= threshold
      rows <- match(x, ux[part])
      hit <- which(!is.na(rows) & keep[rows])
      found[hit] <- match(ut[best[rows[hit]]], table)
      score[hit] <- top[rows[hit]]
    }
  }
  data.frame(x = x, row = found, match = table[found], similarity = round(score, 3), stringsAsFactors = FALSE)
}
