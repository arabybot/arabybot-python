glue_latin <- function(x) {
  x <- suball("[^a-z ]", "", suball("[-_.,;/]", " ", fold(x)))
  x <- paste0(" ", suball(" +", " ", x), " ")
  x <- suball(" (bin|ibn|ben|bint|bent|ould|wuld)(?= )", "", x)
  x <- suball(" (abd[aeiou]*[lrsnzdt]?) (?:(al|el|ul|ar|er|as|es|an|en|ad|ed|at|et|az|ez|ash|esh|ach|ech) )?(?=[a-z])", " \\1_\\2_", x)
  x <- suball("(?<=[a-z]) (al|el|ad|ed|ud|ul|il) ?(din|deen|dine|dyn) ", "_\\1_\\2 ", x)
  x <- suball("(?<=[a-z]) ([aeu](?:l|d)d(?:in|een|ine)) ", "_\\1 ", x)
  x <- suball(" (al|el|ul|as(?= s)|es(?= s)|ar(?= r)|er(?= r)|an(?= n)|en(?= n)|ad(?= d)|ed(?= d)|at(?= t)|et(?= t)|az(?= z)|ez(?= z)|ash(?= sh)|esh(?= sh)|ech(?= ch)|ach(?= ch)) (?=[a-z]{2})", " \\1_", x)
  x <- suball(" (abu|abou|abo|bu|bou|umm|oum|um|om) (?=[a-z])", " \\1_", x)
  suball("^ +| +$", "", suball("_+", "_", x))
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

word_grid <- function(w, words) {
  n <- lengths(w)
  out <- matrix(0L, length(w), max(1L, n))
  out[cbind(rep(seq_along(w), n), sequence(n))] <- match(unlist(w), words)
  out
}

# For pairs of names, given as rows of word numbers with 0 after the end: the words of the shorter name, in their order, each
# against the best word of the longer one. value(i, j) is the similarity of words i and j.
score_pairs <- function(a, b, whole, value) {
  n <- nrow(a)
  na <- rowSums(a > 0L)
  nb <- rowSums(b > 0L)
  wide <- max(ncol(a), ncol(b))
  a <- cbind(a, matrix(0L, n, wide - ncol(a)))
  b <- cbind(b, matrix(0L, n, wide - ncol(b)))
  uneven <- na != nb
  turn <- na > nb
  shorter <- a
  shorter[turn, ] <- b[turn, ]
  b[turn, ] <- a[turn, ]
  few <- pmin(na, nb)
  many <- pmax(na, nb)
  best <- matrix(0, n, wide + 1L)
  out <- rep(-Inf, n)
  for (r in seq_len(wide)) {
    before <- best
    best[] <- -Inf
    for (s in seq_len(wide)) {
      here <- rep(-Inf, n)
      if (s >= r) {
        both <- which(shorter[, r] > 0L & b[, s] > 0L)
        here[both] <- log(value(shorter[both, r], b[both, s]))
      }
      best[, s + 1L] <- pmax(best[, s], before[, s] + here)
    }
    ends <- which(few == r)
    out[ends] <- best[cbind(ends, many[ends] + 1L)] / r
  }
  out <- exp(out)
  if (whole) out[uneven] <- 0
  out
}

# Similarities of words i and j; pairs that cannot be alike are left at next to nothing.
word_similarity <- function(i, j, words, sounds = name_sounds(words), arabic = is_arabic(words)) {
  out <- rep(1e-6, length(i))
  heard <- sounds[i] != "" & sounds[j] != ""
  out[heard & sounds[i] == sounds[j]] <- 1
  cross <- arabic[i] != arabic[j]
  size <- nchar(sounds)
  for (kind in c("latin", "cross")) {
    part <- which(heard & out < 1 & cross == (kind == "cross"))
    if (!length(part)) next
    counts <- count_sounds(sounds, kind)
    part <- part[least_distance(i[part], j[part], counts, size, kind) < cuts[[kind]][["at"]] + 3]
    for (piece in split(part, ceiling(seq_along(part) / 50000))) {
      turn <- kind == "cross" & arabic[j[piece]]
      a <- sounds[ifelse(turn, j[piece], i[piece])]
      b <- sounds[ifelse(turn, i[piece], j[piece])]
      out[piece] <- pmax(sound_similarity(a, b, kind), 1e-6)
    }
  }
  out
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
  words <- unique(c(unlist(wx), unlist(wy)))
  if (!length(words)) {
    out[ok] <- 0
    return(out)
  }
  sounds <- name_sounds(words)
  arabic <- is_arabic(words)
  value <- function(i, j) {
    key <- (i - 1) * length(words) + j
    once <- !duplicated(key)
    word_similarity(i[once], j[once], words, sounds, arabic)[match(key, key[once])]
  }
  out[ok] <- score_pairs(word_grid(wx, words)[match(x[ok], ux), , drop = FALSE],
                         word_grid(wy, words)[match(y[ok], uy), , drop = FALSE], whole, value)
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
  wx <- name_words(ux)
  wt <- name_words(ut)
  if (length(unlist(wx)) && length(unlist(wt))) {
    words <- unlist(wt)[!duplicated(unlist(wt))]
    grid <- word_grid(wt, words)
    step <- max(1L, floor(200000 / length(ut)))
    for (part in split(seq_along(ux), ceiling(seq_along(ux) / step))) {
      asked <- unique(unlist(wx[part]))
      all <- c(asked, words)
      size <- length(asked)
      table_of <- matrix(word_similarity(rep(seq_len(size), length(words)), size + rep(seq_along(words), each = size), all), size)
      a <- word_grid(wx[part], asked)[rep(seq_along(part), each = length(ut)), , drop = FALSE]
      b <- grid[rep(seq_along(ut), length(part)), , drop = FALSE]
      # score_pairs() may turn a pair round, so the numbers of the table's words begin after those of the asked ones
      b[b > 0L] <- b[b > 0L] + size
      s <- matrix(score_pairs(a, b, whole, function(i, j) table_of[cbind(pmin(i, j), pmax(i, j) - size)]), nrow = length(ut))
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
