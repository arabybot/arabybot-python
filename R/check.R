beside_cname <- c("CNAME", "RRSIG", "NSEC", "NSEC3", "KEY", "SIG")
txt_limit <- 255L
most_lookups <- 10L

# A name for a message: without the "@" that stands for a zone whose name nobody said.
shown <- function(name) sub("\\.@$", "", name)
written <- function(name) if (endsWith(name, unknown_origin)) shown(name) else paste0(name, ".")

address_type <- function(text) {
  if (grepl("^[0-9]{1,3}(\\.[0-9]{1,3}){3}\\.?$", text)) "A"
  else if (grepl("^[0-9A-Fa-f:.]*:[0-9A-Fa-f:.]*$", text)) "AAAA"
  else NA_character_
}

find_faults <- function(zone) {
  faults <- zone$faults
  add <- function(line, code, message) faults[[length(faults) + 1L]] <<- list(line = line, code = code, message = message)
  records <- zone$records
  if (length(records)) {
    by_name <- split(records, vapply(records, `[[`, "", "name"))
    for (record in records) {
      check_names(add, record, zone$origin)
      if (record$type == "MX") check_mx(add, record, by_name)
    }
    for (name in names(by_name)) check_cname(add, name, by_name[[name]])
    whole <- vapply(records, function(r) r$type == "TXT" && is_whole(add, r), NA)
    texts <- records[whole]
    check_spf(add, Filter(function(r) is_spf(r$text), texts))
    check_dmarc(add, texts)
    check_duplicates(add, records)
  }
  out <- data.frame(line = vapply(faults, function(f) as.integer(f$line), 1L), code = vapply(faults, `[[`, "", "code"),
                    message = vapply(faults, `[[`, "", "message"), stringsAsFactors = FALSE)
  out <- unique(out)
  out <- out[order(out$line, out$code), , drop = FALSE]
  rownames(out) <- NULL
  out
}

check_names <- function(add, record, zone) {
  check_name(add, record$owner$text, record$owner$line, record$owner_origin, zone)
  for (place in name_places(record$type)) {
    if (place > length(record$data)) next
    text <- record$data[place]
    line <- record$lines[place]
    type <- address_type(text)
    if (is.na(type)) {
      check_name(add, text, line, record$origin, zone)
      next
    }
    advice <- if (endsWith(record$type, "NAME")) sprintf("Use an %s record for %s.", type, text)
      else sprintf("Give %s a name with an %s record, and write that name here.", text, type)
    add(line, "points-to-address", sprintf("%s points to a name, not to an address. %s", record$type, advice))
  }
}

check_name <- function(add, text, line, origin, zone) {
  if (any(utf8ToInt(text) > 127L)) {
    ascii <- to_ascii(text)
    add(line, "not-ascii", if (is.na(ascii))
      sprintf("DNS holds ASCII only, and \u201c%s\u201d is too long for its xn-- form. Choose a shorter name.", text)
      else sprintf("DNS holds ASCII only. Write \u201c%s\u201d instead of \u201c%s\u201d.", ascii, text))
  } else if (text != unknown_origin && !endsWith(text, ".") &&
             any(endsWith(paste0(".", tolower(text)), paste0(".", c(origin, zone))))) {
    add(line, "missing-dot", sprintf("DNS reads \u201c%s\u201d as %s. End it with a dot: \u201c%s.\u201d", text, absolute(text, origin), text))
  }
}

check_mx <- function(add, record, by_name) {
  if (length(record$data) < 2L || !grepl("^[0-9]+$", record$data[1L])) {
    add(record$line, "mx-incomplete", "An MX record needs a number and a name, like \u201c10 mail.example.com.\u201d")
    return()
  }
  cname <- Filter(function(r) r$type == "CNAME", by_name[[record$target]])
  if (!length(cname)) return()
  server <- shown(record$target)
  add(record$line, "mx-to-cname", sprintf(
    "%s is a CNAME, and an MX record must not point to one. Write \u201c%s\u201d here, or give %s its own A record.",
    server, written(cname[[1L]]$target), server))
}

check_cname <- function(add, name, records) {
  kind <- vapply(records, `[[`, "", "type")
  cnames <- records[kind == "CNAME"]
  if (!length(cnames)) return()
  line <- cnames[[1L]]$line
  for (record in cnames) if (!identical(record$target, cnames[[1L]]$target)) {
    add(record$line, "cname-not-alone", sprintf("%s has a CNAME on line %d already, and only one is allowed. Remove one of them.", shown(name), line))
  }
  others <- setdiff(unique(kind), beside_cname)
  if ("SOA" %in% others) {
    add(line, "cname-not-alone", sprintf(paste(
      "%s is the zone's own name, which has SOA and NS records and cannot have a CNAME.",
      "Use A and AAAA records, or the ALIAS type if your provider has it."), shown(name)))
  } else if (length(others)) {
    add(line, "cname-not-alone", sprintf("%s has a CNAME and also %s. A CNAME stands alone: keep it or the others.", shown(name), paste(others, collapse = ", ")))
  }
}

# Reports a TXT record that DNS will not hold as it was meant. TRUE when there is nothing to report.
is_whole <- function(add, record) {
  loose <- any(!record$quoted)
  if (loose && grepl("^;\\s*[A-Za-z0-9_-]+\\s*=", record$comment)) {
    add(record$line, "txt-unquoted", sprintf(
      "The semicolon starts a comment, so DNS holds only \u201c%s\u201d. Put the whole text in quotation marks.", paste(record$data, collapse = " ")))
    return(FALSE)
  }
  if (loose && length(record$data) > 1L) {
    add(record$line, "txt-unquoted", "Without quotation marks the words are joined without spaces. Put the whole text in quotation marks.")
    return(FALSE)
  }
  size <- vapply(record$data, function(x) length(unescape(x)), 1L, USE.NAMES = FALSE)
  for (i in which(size > txt_limit)) {
    add(record$lines[i], "txt-too-long", sprintf(
      "One quoted string holds %d bytes, and this one has %d. Split it into several, each in its own quotation marks.", txt_limit, size[i]))
  }
  all(size <= txt_limit)
}

only_one <- function(add, records, code, kind, advice) {
  for (same in split(records, vapply(records, `[[`, "", "name"))) {
    same <- same[!duplicated(vapply(same, `[[`, "", "text"))]
    for (record in same[-1L]) {
      add(record$line, code, sprintf("%s has %s record on line %d already, and receivers use neither when there are two. %s",
                                     shown(record$name), kind, same[[1L]]$line, advice))
    }
  }
}

is_spf <- function(text) grepl("^v=spf1( |$)", text, ignore.case = TRUE)

check_spf <- function(add, records) {
  if (!length(records)) return()
  only_one(add, records, "two-spf", "an SPF", "Merge them into one.")
  texts <- list()
  for (record in records) texts[[record$name]] <- record$text
  for (record in records) {
    count <- spf_lookups(record$text, texts, record$name)
    if (count > most_lookups) add(record$line, "spf-lookups", sprintf(paste(
      "This SPF record needs at least %d DNS lookups, and receivers reject it after %d.",
      "Remove an include, or write the addresses behind it."), count, most_lookups))
  }
}

# How many DNS questions an SPF record asks at least (RFC 7208). An include that is in the same zone is followed, any other
# counts as one. 100 is enough to say how bad it is, and an end for a zone made to run in circles.
spf_lookups <- function(text, texts, seen, total = 0L) {
  terms <- strsplit(tolower(trimws(text)), "\\s+")[[1]][-1L]
  stop_at <- grep("^[+~?-]?all$", terms)
  if (length(stop_at)) terms <- grep("^redirect=", terms[seq_len(stop_at[1L] - 1L)], value = TRUE, invert = TRUE)
  asks <- grep("^([+~?-]?(include:.*|exists:.*|(a|mx|ptr)([:/].*)?)|redirect=.*)$", terms, value = TRUE)
  for (term in asks) {
    if (total >= 100L) return(total)
    total <- total + 1L
    target <- if (grepl("^[+~?-]?include:|^redirect=", term)) sub("\\.$", "", sub("^([+~?-]?include:|redirect=)", "", term)) else ""
    if (nzchar(target) && !is.null(texts[[target, exact = TRUE]]) && !target %in% seen) {
      total <- spf_lookups(texts[[target, exact = TRUE]], texts, c(seen, target), total)
    }
  }
  total
}

is_dmarc <- function(text) grepl("^\\s*v\\s*=\\s*dmarc1\\b", text, ignore.case = TRUE, perl = TRUE)

check_dmarc <- function(add, texts) {
  here <- vapply(texts, function(r) startsWith(r$name, "_dmarc."), NA)
  only_one(add, Filter(function(r) is_dmarc(r$text), texts[here]), "two-dmarc", "a DMARC", "Remove one of them.")
  for (record in texts[here]) for (message in dmarc_faults(record$text)) add(record$line, "dmarc-syntax", message)
  for (record in texts[!here]) {
    # "example.net._report._dmarc" allows reports about example.net, and a wildcard answers for _dmarc too
    if (!is_dmarc(record$text) || grepl("._report._dmarc.", record$name, fixed = TRUE) || startsWith(record$name, "*.")) next
    place <- shown(paste0("_dmarc.", sub("^dmarc\\.", "", record$name)))
    add(record$line, "dmarc-place", sprintf("Receivers look for DMARC at %s, not at %s. Move the record there.", place, shown(record$name)))
  }
}

# What is wrong with the text of a DMARC record (RFC 9989).
dmarc_faults <- function(text) {
  tags <- trimws(strsplit(text, ";", fixed = TRUE)[[1]])
  tags <- tags[nzchar(tags)]
  name <- trimws(sub("=.*$", "", tags))
  value <- ifelse(grepl("=", tags, fixed = TRUE), trimws(sub("^[^=]*=", "", tags)), NA)
  key <- tolower(name)
  if (!length(tags) || key[1L] != "v" || !identical(value[1L], "DMARC1")) {
    return("Receivers ignore this record. Begin it with v=DMARC1, in exactly these letters.")
  }
  found <- character()
  for (i in seq_along(tags)) {
    if (key[i] %in% key[seq_len(i - 1L)]) found <- c(found, sprintf("\u201c%s\u201d is there twice. Keep one.", key[i]))
    if (is.na(value[i])) {
      found <- c(found, sprintf("\u201c%s\u201d has no value. Write it as tag=value, with a semicolon before and after.", name[i]))
    } else if (key[i] %in% c("p", "sp", "np")) {
      if (!tolower(value[i]) %in% c("none", "quarantine", "reject")) {
        found <- c(found, sprintf("\u201c%s=%s\u201d is not a policy. Write none, quarantine or reject.", name[i], value[i]))
      }
    } else if (key[i] %in% c("rua", "ruf")) {
      address <- trimws(strsplit(paste0(value[i], ","), ",", fixed = TRUE)[[1]])
      bare <- address[!grepl("^[a-z][a-z0-9+.-]*:", address, ignore.case = TRUE)]
      if (length(bare)) found <- c(found, sprintf("Reports go to an address with mailto: in front. Write %s=mailto:%s.",
                                                 name[i], if (nzchar(bare[1L])) bare[1L] else "dmarc@example.com"))
    }
  }
  if (!"p" %in% key) found <- c(found, "The policy is missing. Add p=none, p=quarantine or p=reject.")
  found
}

# The data in a form that is equal when the records are.
content <- function(record) {
  if (record$type == "TXT") return(paste(vapply(record$data, function(x) paste(unescape(x), collapse = ""), ""), collapse = " "))
  data <- tolower(record$data)
  for (place in name_places(record$type)) if (place <= length(data)) data[place] <- absolute(record$data[place], record$origin)
  paste(data, collapse = " ")
}

check_duplicates <- function(add, records) {
  records <- Filter(function(r) r$type != "SOA", records) # a zone transfer begins and ends with it
  key <- vapply(records, function(r) paste(r$name, r$type, content(r), sep = "\t"), "")
  first <- match(key, key)
  for (i in which(duplicated(key))) {
    add(records[[i]]$line, "duplicate", sprintf("The same %s record is on line %d already. Remove one of them.", records[[i]]$type, records[[first[i]]]$line))
  }
}
