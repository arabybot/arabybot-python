\name{arabicnames-package}
\alias{arabicnames-package}
\alias{arabicnames}
\docType{package}
\title{Match Arabic Names Across Latin Spellings and Scripts}
\description{
One Arabic name has many Latin spellings: "Mohamed", "Mohammed" and "Muhammad" are the same name, and so are
"Abderrahmane" and "Abdul Rahman". Ordinary edit distance and Soundex do poorly on them. This package tells whether two
spellings stand for the same name, for single names and for full names, in Latin letters, in Arabic letters, or one in each.
}
\details{
\code{\link{same_name}} and \code{\link{compare_names}} compare names pair by pair, \code{\link{match_names}} looks up a
list of names in another one, and \code{\link{latin_spellings}} and \code{\link{arabic_spellings}} read the included counts
of spellings, \code{\link{name_spellings}}.

Two people can carry the same name. The functions compare names, not people: for joining lists of people, use a date of birth
or another field beside the name.
}
\references{
The data and how they were collected: \url{https://arabybot.com/tools/arabic-name-in-english}
}
\keyword{package}
