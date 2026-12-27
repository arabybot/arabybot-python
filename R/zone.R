# One text and one origin per zone, from files or from text itself.
zone_input <- function(file, text, origin) {
  if (missing(text)) {
    file <- as.character(file)
    text <- lapply(file, function(f) readLines(f, warn = FALSE, encoding = "UTF-8"))
    label <- file
    if (identical(origin, "file")) origin <- sub("\\.(db|zone|txt|hosts|dns)$", "", basename(file), ignore.case = TRUE)
  } else {
    if (!missing(file)) stop("give 'file' or 'text', not both")
    if (identical(origin, "file")) stop("origin = \"file\" needs files")
    text <- list(as.character(text))
    label <- NA_character_
  }
  if (!is.null(origin) && !length(origin) %in% c(1L, length(text))) stop("'origin' must have length 1 or one element for each file")
  list(text = text, label = label, origin = if (is.null(origin)) rep(NA_character_, length(text)) else rep_len(as.character(origin), length(text)))
}

bind <- function(tables, label, empty) {
  tables <- Map(function(t, l) if (nrow(t)) cbind(data.frame(file = l, stringsAsFactors = FALSE), t), tables, label)
  out <- do.call(rbind, c(Filter(Negate(is.null), tables), list(empty)))
  rownames(out) <- NULL
  if (all(is.na(label))) out$file <- NULL
  out
}

record_table <- function(zone) {
  r <- zone$records
  dotted <- function(x) ifelse(x == "", ".", ifelse(x == unknown_origin, x, ifelse(endsWith(x, unknown_origin), shown(x), paste0(x, "."))))
  data <- vapply(r, function(x) {
    if (x$type %in% c("TXT", "SPF")) return(x$text)
    value <- x$data
    for (place in name_places(x$type)) if (place <= length(value) && is.na(address_type(value[place]))) value[place] <- dotted(absolute(value[place], x$origin))
    value[x$quoted] <- paste0("\"", value[x$quoted], "\"")
    paste(value, collapse = " ")
  }, "")
  data.frame(name = dotted(vapply(r, `[[`, "", "name")), ttl = as.integer(vapply(r, `[[`, 1, "ttl")), type = vapply(r, `[[`, "", "type"),
             data = data, line = vapply(r, function(x) as.integer(x$line), 1L), stringsAsFactors = FALSE)
}

read_zone <- function(file, text, origin = NULL) {
  input <- zone_input(file, text, origin)
  zones <- Map(parse_zone, input$text, input$origin)
  faults <- sum(vapply(zones, function(z) length(z$faults), 1L))
  if (faults) warning(sprintf(ngettext(faults, "%d place could not be read; check_zone() names it", "%d places could not be read; check_zone() names them"), faults), call. = FALSE)
  bind(lapply(zones, record_table), input$label, data.frame(file = character(), name = character(), ttl = integer(),
    type = character(), data = character(), line = integer(), stringsAsFactors = FALSE))
}

check_zone <- function(file, text, origin = NULL) {
  input <- zone_input(file, text, origin)
  zones <- Map(parse_zone, input$text, input$origin)
  bind(lapply(zones, find_faults), input$label, data.frame(file = character(), line = integer(), code = character(),
    message = character(), stringsAsFactors = FALSE))
}

compare_zones <- function(old, new, ttl = FALSE) {
  need <- c("name", "ttl", "type", "data")
  if (!all(need %in% names(old)) || !all(need %in% names(new))) stop("'old' and 'new' must be data frames from read_zone()")
  serial <- function(z) z[z$type != "SOA", need]
  old <- unique(serial(old))
  new <- unique(serial(new))
  # host names and addresses do not care about capital letters, texts do
  key <- function(z) paste(z$name, z$type, ifelse(z$type %in% c("TXT", "SPF"), z$data, tolower(z$data)), if (ttl) z$ttl else "", sep = "\t")
  gone <- old[!key(old) %in% key(new), , drop = FALSE]
  added <- new[!key(new) %in% key(old), , drop = FALSE]
  out <- rbind(cbind(change = rep("removed", nrow(gone)), gone), cbind(change = rep("added", nrow(added)), added))
  out <- out[order(out$name, out$type, out$change != "removed"), , drop = FALSE]
  rownames(out) <- NULL
  out
}
