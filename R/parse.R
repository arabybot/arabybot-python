unknown_origin <- "@"
classes <- c("IN", "CH", "HS", "CS")
types <- strsplit(paste(
  "A A6 AAAA AFSDB ALIAS AMTRELAY ANAME APL ATMA AVC CAA CDNSKEY CDS CERT CNAME CSYNC DHCID DLV DNAME DNSKEY DOA DS DSYNC",
  "EID EUI48 EUI64 GPOS HINFO HIP HTTPS IPSECKEY ISDN KEY KX L32 L64 LOC LP MB MG MINFO MR MX NAPTR NID NS NSAP NSEC NSEC3",
  "NSEC3PARAM OPENPGPKEY PTR PX RESINFO RKEY RP RRSIG RT SIG SMIMEA SOA SPF SRV SSHFP SVCB TA TKEY TLSA TSIG TXT URI",
  "WALLET WKS X25 ZONEMD"), " ")[[1]]
ttl_pattern <- "^(?:[0-9]{1,10}|(?:[0-9]{1,10}[smhdwSMHDW])+)$"

# Which values of a record are names.
name_places <- function(type) {
  switch(type, CNAME = , DNAME = , ALIAS = , ANAME = , NS = , PTR = 1L, MX = 2L, SRV = 4L, SOA = 1:2, integer())
}

# A name as DNS reads it, in small letters and without the dot at the end.
absolute <- function(name, origin) {
  if (name == "@") return(origin)
  if (endsWith(name, ".") && !endsWith(name, "\\.")) return(tolower(substr(name, 1L, nchar(name) - 1L)))
  tolower(if (nzchar(origin)) paste0(name, ".", origin) else name)
}

seconds <- function(text) {
  if (grepl("^[0-9]+$", text)) return(as.numeric(text))
  part <- regmatches(tolower(text), gregexpr("[0-9]+[smhdw]", tolower(text)))[[1]]
  unit <- c(s = 1, m = 60, h = 3600, d = 86400, w = 604800)
  sum(as.numeric(sub("[a-z]$", "", part)) * unit[sub("^[0-9]+", "", part)])
}

# The bytes that DNS holds: "\." in the file is a dot, and "\065" is an A.
unescape <- function(text) {
  if (!grepl("\\", text, fixed = TRUE)) return(charToRaw(text))
  raw <- charToRaw(text)
  n <- length(raw)
  digit <- raw >= as.raw(48L) & raw <= as.raw(57L)
  out <- raw(n)
  k <- 0L
  i <- 1L
  while (i <= n) {
    k <- k + 1L
    if (raw[i] != as.raw(92L) || i == n) {
      out[k] <- raw[i]
      i <- i + 1L
    } else if (i + 3L <= n && all(digit[i + 1:3])) {
      out[k] <- as.raw(as.integer(rawToChar(raw[i + 1:3])) %% 256L)
      i <- i + 4L
    } else {
      out[k] <- raw[i + 1L]
      i <- i + 2L
    }
  }
  out[seq_len(k)]
}

readable <- function(raw) {
  raw <- raw[raw != as.raw(0L)]
  text <- rawToChar(raw)
  Encoding(text) <- "UTF-8"
  if (validUTF8(text)) text else iconv(text, "UTF-8", "UTF-8", sub = "\ufffd")
}

# Cuts the text into tokens and puts those of one record together. Each entry: text, line, quoted, at_edge, comment.
read_entries <- function(text, wrong) {
  token <- "\"(?:\\\\[^\\n]|[^\"\\\\\\n])*\\\\?\"?|;[^\\n]*|\\n|[()]|(?:\\\\[^\\n]|[^\\s;()\"\\\\])+\\\\?|\\\\"
  at <- gregexpr(token, text, perl = TRUE)[[1]]
  if (at[1L] < 0L) return(list())
  part <- regmatches(text, list(at))[[1]]
  line <- cumsum(c(1L, part == "\n"))[seq_along(part)]
  after_break <- at == 1L | substring(text, at - 1L, at - 1L) == "\n"
  sign <- substr(part, 1L, 1L)
  bracket <- c("(" = 1L, ")" = -1L)[part]
  depth <- 0L
  opened <- 0L
  group <- integer(length(part))
  now <- 1L
  for (i in which(part %in% c("\n", "(", ")"))) {
    if (part[i] == "\n") {
      if (depth == 0L) group[i] <- 1L
    } else if (part[i] == "(") {
      if (depth == 0L) opened <- line[i]
      depth <- depth + 1L
    } else if (depth == 0L) {
      wrong(line[i], "This bracket closes nothing. Remove it.")
    } else {
      depth <- depth - 1L
    }
  }
  if (depth > 0L) wrong(opened, "This bracket is never closed, so the rest of the file is read as one record. Close it with \u201c)\u201d.")
  group <- cumsum(c(0L, group))[seq_along(part)]
  open_quote <- sign == "\"" & (nchar(part) < 2L | !grepl("^\"(?:\\\\.|[^\"\\\\])*\"$", part, perl = TRUE))
  for (i in which(open_quote)) wrong(line[i], "The closing quotation mark is missing. Add it.")
  value <- !(part %in% c("\n", "(", ")")) & sign != ";"
  note <- sign == ";"
  lapply(split(seq_along(part), group), function(i) {
    v <- i[value[i]]
    if (!length(v)) return(NULL)
    quoted <- sign[v] == "\""
    text <- part[v]
    text[quoted] <- sub("^\"", "", ifelse(open_quote[v][quoted], text[quoted], sub("\"$", "", text[quoted])))
    n <- i[note[i] & i > v[1L]]
    list(text = sub("\r$", "", text), line = line[v], quoted = quoted, at_edge = after_break[v[1L]], comment = if (length(n)) sub("\r$", "", part[n[1L]]) else "")
  }) -> entries
  entries[!vapply(entries, is.null, NA)]
}

# The bytes of each line, with the sign that ends it. Works on bytes, so no version of R minds what they mean.
split_lines <- function(raw) split(raw, cumsum(c(0L, raw[-length(raw)] == as.raw(10L))))

line_as_utf8 <- function(raw) {
  text <- rawToChar(raw)
  if (!validUTF8(text)) return(iconv(list(raw), "latin1", "UTF-8"))
  Encoding(text) <- "UTF-8"
  text
}

# The records of one zone as a list, with everything that the checks need.
parse_zone <- function(text, origin = NULL) {
  faults <- list()
  wrong <- function(line, message) faults[[length(faults) + 1L]] <<- list(line = line, code = "syntax", message = message)
  # Old files can hold lines in Latin-1. They are no valid UTF-8, and the text functions of R stop there or change them.
  text <- as.character(text)
  odd <- !validUTF8(text) & Encoding(text) != "latin1"
  text[odd] <- vapply(text[odd], function(t) paste(vapply(split_lines(charToRaw(t)), line_as_utf8, ""), collapse = ""), "", USE.NAMES = FALSE)
  text <- paste(enc2utf8(text), collapse = "\n")
  text <- sub("^\ufeff", "", text)
  origin <- if (length(origin) && !is.na(origin)) tolower(gsub("^\\.+|\\.+$", "", origin)) else ""
  if (!nzchar(origin)) origin <- unknown_origin
  zone <- origin
  owner <- NULL
  owner_origin <- origin
  default_ttl <- last_ttl <- NA_real_
  records <- list()
  for (entry in read_entries(text, wrong)) {
    first <- entry$text[1L]
    from <- 1L
    if (entry$at_edge && !entry$quoted[1L] && startsWith(first, "$")) {
      word <- toupper(first)
      value <- if (length(entry$text) > 1L) entry$text[2L] else ""
      if (word == "$ORIGIN") {
        if (nzchar(value)) {
          origin <- absolute(value, origin)
          if (zone == unknown_origin) zone <- origin
        } else wrong(entry$line[1L], "The name after $ORIGIN is missing.")
      } else if (word == "$TTL") {
        if (grepl(ttl_pattern, value, perl = TRUE)) default_ttl <- seconds(value)
        else wrong(entry$line[1L], "Write a time after $TTL, such as 3600 or 1h.")
      } else if (!word %in% c("$INCLUDE", "$GENERATE")) {
        wrong(entry$line[1L], sprintf("\u201c%s\u201d is not an instruction. There are $ORIGIN, $TTL, $INCLUDE and $GENERATE.", first))
      }
      next
    }
    if (entry$at_edge) {
      owner <- list(text = first, line = entry$line[1L])
      owner_origin <- origin
      from <- 2L
    } else if (is.null(owner)) {
      wrong(entry$line[1L], "The line begins with a space, so it belongs to the name above it, and there is none.")
      next
    }
    type <- NULL
    ttl <- NA_real_
    refused <- FALSE
    rest <- if (from <= length(entry$text)) from:length(entry$text) else integer()
    for (i in rest) {
      word <- toupper(entry$text[i])
      if (word %in% types || grepl("^TYPE[0-9]+$", word)) {
        type <- word
        rest <- rest[rest > i]
        break
      }
      if (is.na(ttl) && grepl(ttl_pattern, entry$text[i], perl = TRUE)) ttl <- seconds(entry$text[i])
      else if (!word %in% classes) {
        hint <- if (i == from && !entry$at_edge) " The line begins with a space: remove it if this is a name." else ""
        wrong(entry$line[i], sprintf("\u201c%s\u201d is not a record type.%s", entry$text[i], hint))
        refused <- TRUE
        break
      }
    }
    if (refused) next
    if (is.null(type)) {
      wrong(entry$line[length(entry$line)], "The record type is missing.")
      next
    }
    # A transfer from dig has no $ORIGIN: there the SOA record names the zone.
    if (type == "SOA" && origin == unknown_origin && endsWith(owner$text, ".")) origin <- zone <- owner_origin <- absolute(owner$text, "")
    last_ttl <- c(ttl, default_ttl, last_ttl)
    last_ttl <- last_ttl[!is.na(last_ttl)][1L]
    if (!length(rest)) {
      wrong(entry$line[1L], sprintf("Nothing follows the record type %s.", type))
      next
    }
    data <- entry$text[rest]
    place <- name_places(type)[1L]
    records[[length(records) + 1L]] <- list(
      name = absolute(owner$text, owner_origin), type = type, ttl = last_ttl, line = entry$line[1L], data = data,
      lines = entry$line[rest], quoted = entry$quoted[rest], owner = owner, origin = origin, owner_origin = owner_origin,
      target = if (!is.na(place) && place <= length(data)) absolute(data[place], origin) else NA_character_,
      text = if (type %in% c("TXT", "SPF")) readable(unlist(lapply(data, unescape))) else NA_character_, comment = entry$comment)
  }
  list(origin = zone, records = records, faults = faults)
}
