country_columns <- c("eg", "sa", "ae", "kw", "qa", "bh", "om", "ye", "iq", "sy", "jo", "lb", "ps", "ma", "dz", "tn", "ly", "sd", "mr")

count_people <- function(rows, country) {
  if (is.null(country)) return(rows$people)
  country <- tolower(country)
  unknown <- setdiff(country, country_columns)
  if (length(unknown)) stop("no data for ", paste(unknown, collapse = ", "), "; the countries are ", paste(country_columns, collapse = ", "))
  rowSums(rows[, country, drop = FALSE])
}

spelling_table <- function(rows, column, country) {
  people <- count_people(rows, country)
  out <- data.frame(name = rows[[column]], people = people, stringsAsFactors = FALSE)
  out <- out[out$people > 0, , drop = FALSE]
  out <- out[order(-out$people, out$name), , drop = FALSE]
  out$share <- if (nrow(out)) round(out$people / sum(out$people), 3) else numeric()
  names(out)[1L] <- column
  rownames(out) <- NULL
  out
}

latin_spellings <- function(name, country = NULL) {
  stopifnot(is.character(name), length(name) == 1L, !is.na(name))
  data <- arabicnames::name_spellings
  spelling_table(data[plain_arabic(data$arabic) == plain_arabic(name), , drop = FALSE], "latin", country)
}

arabic_spellings <- function(name, country = NULL) {
  stopifnot(is.character(name), length(name) == 1L, !is.na(name))
  data <- arabicnames::name_spellings
  plain <- function(x) suball("[^a-z]", "", fold(x))
  spelling_table(data[plain(data$latin) == plain(name), , drop = FALSE], "arabic", country)
}
