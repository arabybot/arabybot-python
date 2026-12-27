\name{latin_spellings}
\alias{latin_spellings}
\alias{arabic_spellings}
\title{Look Up the Spellings of a Name}
\description{
\code{latin_spellings()} lists how people write an Arabic name in Latin letters. \code{arabic_spellings()} goes the other way
and lists the Arabic names behind a Latin spelling.
}
\usage{
latin_spellings(name, country = NULL)

arabic_spellings(name, country = NULL)
}
\arguments{
\item{name}{One name: in Arabic letters for \code{latin_spellings()}, in Latin letters for \code{arabic_spellings()}. Vowel
signs, marks and hyphens do not matter.}
\item{country}{Two-letter codes of the countries to count, such as \code{"eg"} or \code{c("ma", "dz", "tn")}, or \code{NULL}
for all. The codes are the columns of \code{\link{name_spellings}}.}
}
\value{
A data frame with the spelling (\code{latin} or \code{arabic}), the number of \code{people} and their \code{share}, the most
frequent spelling first. It has no rows when the name is not in the data.
}
\examples{
mohamed <- "\u0645\u062d\u0645\u062f"
head(latin_spellings(mohamed))
head(latin_spellings(mohamed, country = c("jo", "sy")))

# how many names hide behind one spelling?
nrow(arabic_spellings("Salem"))
}
