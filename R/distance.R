symbol_codes <- strsplit(symbols, "")[[1]]
cost_matrix <- function(values) matrix(values, nrow = length(symbol_codes), byrow = TRUE)
costs <- list(latin = cost_matrix(cost_latin), cross = cost_matrix(cost_cross))
cuts <- list(latin = cut_latin, cross = cut_cross)

# Sounds as a matrix of numbers: one row per name, 0 after the end.
encode <- function(x) {
  parts <- strsplit(x, "")
  width <- max(1L, lengths(parts))
  t(vapply(parts, function(p) c(match(p, symbol_codes), integer(width - length(p))), integer(width), USE.NAMES = FALSE)) -> m
  if (width == 1L) matrix(m, ncol = 1L) else m
}

# Weighted edit distance of a[i] and b[i] for all i at once: the loops run over letters, not over names.
sound_distance <- function(a, b, cost) {
  la <- nchar(a)
  lb <- nchar(b)
  ma <- encode(a)
  mb <- encode(b)
  n <- length(a)
  drop <- c(0, cost[, 1L])
  swap <- cost[, -1L, drop = FALSE]
  row <- matrix(0, n, ncol(mb) + 1L)
  for (j in seq_len(ncol(mb))) row[, j + 1L] <- row[, j] + drop[mb[, j] + 1L]
  out <- numeric(n)
  pick <- cbind(seq_len(n), lb + 1L)
  out[la == 0L] <- row[pick][la == 0L]
  for (i in seq_len(ncol(ma))) {
    x <- ma[, i]
    leave <- drop[x + 1L]
    before <- row
    row[, 1L] <- before[, 1L] + leave
    for (j in seq_len(ncol(mb))) {
      y <- mb[, j]
      change <- numeric(n)
      both <- x > 0L & y > 0L
      change[both] <- swap[cbind(x[both], y[both])]
      row[, j + 1L] <- pmin(before[, j] + change, before[, j + 1L] + leave, row[, j] + drop[y + 1L])
    }
    ends <- la == i
    out[ends] <- row[pick][ends]
  }
  out / sqrt((la + lb) / 2)
}

# How alike two single names are, 0 to 1. kind: "latin" for two names in one script, "cross" for Arabic against Latin.
sound_similarity <- function(a, b, kind) {
  cut <- cuts[[kind]]
  1 / (1 + exp(cut[["slope"]] * (sound_distance(a, b, costs[[kind]]) - cut[["at"]])))
}
