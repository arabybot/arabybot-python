\name{match_names}
\alias{match_names}
\title{Look Up Names in a Table of Names}
\description{
Finds for each name in \code{x} the most similar name in \code{table}, as \code{\link{match}} does for equal values.
}
\usage{
match_names(x, table, threshold = 0.5, whole = FALSE)
}
\arguments{
\item{x}{Character vector, the names to look for.}
\item{table}{Character vector, the names to look in.}
\item{threshold}{Matches below this similarity are left out.}
\item{whole}{As in \code{\link{compare_names}}: must both names have the same number of words?}
}
\details{
Every name is compared with every other one. Among equally similar names the first one in \code{table} is taken.
}
\value{
A data frame with one row for each element of \code{x} and the columns \code{x}, \code{row} (the position in \code{table}, or
\code{NA}), \code{match} (the name found there) and \code{similarity}.
}
\seealso{\code{\link{compare_names}}, which explains the similarity.}
\examples{
visitors <- c("Mohamed Abdelrahman", "Khadija Bennani", "Yasser Hamdy", "John Smith")
members <- c("Yasir Hamdi", "Muhammad Abd al-Rahman", "Khadidja Benani")
found <- match_names(visitors, members)
found

# rows without a match
visitors[is.na(found$row)]
}
