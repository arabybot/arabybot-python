\name{name_sounds}
\alias{name_sounds}
\title{Turn Names into Sounds}
\description{
Gives the form in which \code{\link{compare_names}} compares single names. It is useful as a key for grouping, and to see why
two names match or not.
}
\usage{
name_sounds(x)
}
\arguments{
\item{x}{Character vector of single names, in Latin or in Arabic letters.}
}
\details{
Each sound is one character. Capital letters stand for sounds with two letters or none in Latin script: \code{S} for "sh",
\code{T} for "th", \code{D} for "dh", \code{G} for "gh", \code{E} for "ai" and "ei", \code{O} for "au" and "aw", \code{A} for
the Arabic letter ain; \code{x} is "kh", and \code{c} is a "ch" that may be read in the English or in the French way. The
article is left out, and double letters count once.
}
\value{A character vector of the same length as \code{x}.}
\examples{
name_sounds(c("Khaled", "Shareef", "Al-Hassan", "Elhassan", "Abderrahmane", "Abdul Rahman"))
}
