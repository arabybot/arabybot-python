# The xn-- form of a name (RFC 3492). Labels are folded to small letters; names that need more than that are rare in zones.
digits36 <- c(letters, 0:9)

adapt <- function(delta, points, first) {
  delta <- if (first) delta %/% 700 else delta %/% 2
  delta <- delta + delta %/% points
  k <- 0
  while (delta > 455) {
    delta <- delta %/% 35
    k <- k + 36
  }
  k + (36 * delta) %/% (delta + 38)
}

encode_label <- function(label) {
  code <- utf8ToInt(label)
  if (all(code < 128)) return(label)
  basic <- code[code < 128]
  out <- if (length(basic)) paste0(intToUtf8(basic), "-") else ""
  n <- 128
  delta <- 0
  bias <- 72
  done <- length(basic)
  while (done < length(code)) {
    m <- min(code[code >= n])
    delta <- delta + (m - n) * (done + 1)
    n <- m
    for (c in code) {
      if (c < n) delta <- delta + 1
      if (c == n) {
        q <- delta
        k <- 36
        repeat {
          t <- max(1, min(26, k - bias))
          if (q < t) break
          out <- paste0(out, digits36[t + (q - t) %% (36 - t) + 1])
          q <- (q - t) %/% (36 - t)
          k <- k + 36
        }
        out <- paste0(out, digits36[q + 1])
        bias <- adapt(delta, done + 1, done == length(basic))
        delta <- 0
        done <- done + 1
      }
    }
    delta <- delta + 1
    n <- n + 1
  }
  paste0("xn--", out)
}

# NA when a label is too long for DNS.
to_ascii <- function(name) {
  dot <- endsWith(name, ".")
  label <- vapply(strsplit(tolower(name), ".", fixed = TRUE)[[1]], encode_label, "", USE.NAMES = FALSE)
  if (any(nchar(label) > 63)) return(NA_character_)
  paste0(paste(label, collapse = "."), if (dot) "." else "")
}
