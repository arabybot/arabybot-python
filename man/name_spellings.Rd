\name{name_spellings}
\alias{name_spellings}
\docType{data}
\title{Latin Spellings of Arabic Names in 19 Countries}
\description{
How people from 19 Arab countries write their names in Latin letters: 4,175 Arabic names in 8,621 pairs of an Arabic name and
a Latin spelling, with the number of people counted for each pair.
}
\usage{name_spellings}
\format{
A data frame with 8,621 rows and 23 columns:
\describe{
\item{arabic}{The name in Arabic letters.}
\item{latin}{The spelling in Latin letters.}
\item{people}{The number of people with this name and this spelling.}
\item{people_born_1960_or_later}{How many of them were born in 1960 or later.}
\item{eg, sa, ae, kw, qa, bh, om, ye, iq, sy, jo, lb, ps, ma, dz, tn, ly, sd, mr}{The number of people by country: Egypt, Saudi
Arabia, United Arab Emirates, Kuwait, Qatar, Bahrain, Oman, Yemen, Iraq, Syria, Jordan, Lebanon, Palestine, Morocco, Algeria,
Tunisia, Libya, Sudan and Mauritania. A person with two citizenships counts in both.}
}
}
\details{
The counts come from people in 'Wikidata' who have a label in Arabic and one in English. They are well-known people, not a
sample of the population: men are far more frequent than women, and the spelling is the one in use in English texts, which
need not be the one in the passport.
}
\source{
'Wikidata', \url{https://www.wikidata.org/}, 24 December 2026 (public domain, CC0). Collected and counted by ArabyBot:
\url{https://arabybot.com/tools/arabic-name-in-english}
}
\examples{
# the three most frequent spellings overall
head(name_spellings[order(-name_spellings$people), c("latin", "people")], 3)

# how is the name Hussein written in Morocco, and how in Iraq?
hussein <- "\u062d\u0633\u064a\u0646"
rbind(cbind(country = "ma", head(latin_spellings(hussein, "ma"), 3)),
      cbind(country = "iq", head(latin_spellings(hussein, "iq"), 3)))
}
\keyword{datasets}
