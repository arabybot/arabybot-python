\name{compare_zones}
\alias{compare_zones}
\title{Compare Two Versions of a Zone}
\description{
Lists the records that were removed and added between two versions, whatever the order and the spelling of the files.
}
\usage{
compare_zones(old, new, ttl = FALSE)
}
\arguments{
\item{old, new}{Data frames from \code{\link{read_zone}}.}
\item{ttl}{If \code{TRUE}, a record whose lifetime alone has changed counts as changed.}
}
\details{
This is of use before a domain moves to other name servers: export the zone at both places and look at what is missing. The SOA
record is left out, because its serial number changes every time. Capital letters matter in TXT records only.
}
\value{
A data frame with the columns \code{change} (\code{"removed"} or \code{"added"}), \code{name}, \code{ttl}, \code{type} and
\code{data}.
}
\seealso{\code{\link{read_zone}}}
\examples{
before <- read_zone(text = c("$ORIGIN example.com.", "@ 300 A 192.0.2.1", "www 300 CNAME @"))
after <- read_zone(text = c("$ORIGIN example.com.",
                            "www 60 CNAME example.com.",
                            "@ 300 A 192.0.2.9"))
compare_zones(before, after)
}
