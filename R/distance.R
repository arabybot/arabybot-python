symbol_codes <- strsplit(symbols, "")[[1]]
cost_matrix <- function(values) matrix(values, nrow = length(symbol_codes), byrow = TRUE)
costs <- list(latin = cost_matrix(cost_latin), cross = cost_matrix(cost_cross))
cuts <- list(latin = cut_latin, cross = cut_cross)

# Sounds that are easily read for one another make a family. A sound that the other name has no partner for in its family
# must be left out or changed into another family, and neither is cheap: that gives a lower bound without any alignment.
families <- lapply(costs, function(cost) {
  swap <- cost[, -1L]
  family <- stats::cutree(stats::hclust(stats::as.dist(swap), "single"), h = 1.5)
  across <- min(swap[outer(family, family, "!=")])
  list(family = family, price = pmin(as.vector(tapply(cost[, 1L], family, min)), across))
})

count_sounds <- function(x, kind) {
  parts <- strsplit(x, "")
  family <- families[[kind]]$family[match(unlist(parts), symbol_codes)]
  size <- max(families[[kind]]$family)
  matrix(tabulate((family - 1L) * length(x) + rep(seq_along(x), lengths(parts)), length(x) * size), ncol = size)
}

least_distance <- function(i, j, counts, lengths, kind) {
  price <- families[[kind]]$price
  more <- less <- numeric(length(i))
  for (f in seq_along(price)) {
    d <- (counts[i, f] - counts[j, f]) * price[f]
    more <- more + pmax(d, 0)
    less <- less + pmax(-d, 0)
  }
  pmax(more, less) / sqrt((lengths[i] + lengths[j]) / 2)
}

# Sounds as a matrix of numbers: one row per name, 0 after the end.
encode <- function(x) {
  parts <- strsplit(x, "")
  width <- max(1L, lengths(parts))
  out <- matrix(0L, length(x), width)
  out[cbind(rep(seq_along(x), lengths(parts)), sequence(lengths(parts)))] <- match(unlist(parts), symbol_codes)
  out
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
