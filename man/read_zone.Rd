\name{read_zone}
\alias{read_zone}
\title{Read DNS Zone Files}
\description{
Reads the records of one or more zone files into a data frame.
}
\usage{
read_zone(file, text, origin = NULL)
}
\arguments{
\item{file}{Paths of zone files.}
\item{text}{Instead of \code{file}: the text of one zone, as one string or as a vector of lines.}
\item{origin}{The name of the domain, for files that say it neither with \code{$ORIGIN} nor with a full name in the SOA
record: one name, or one for each file. \code{"file"} takes it from the names of the files, so that \file{example.com.db} is
the zone \code{example.com}.}
}
\details{
The reader knows the format of RFC 1035: \code{$ORIGIN} and \code{$TTL}, brackets over several lines, comments, times such as
\code{1h30m}, lines that go on with the name above them, and escapes such as \code{\\065}. The directives \code{$INCLUDE} and
\code{$GENERATE} are skipped, because what they bring in is not in the file.

Names are completed the way DNS does it. They end with a dot, in \code{name} and in \code{data}, so that the two can be joined.
A name that belongs to a zone whose name is not known stays short, and the zone itself is \code{"@"}.
}
\value{
A data frame with one row per record:
\item{file}{The path. This column is missing when \code{text} was given.}
\item{name}{The full name in small letters.}
\item{ttl}{The lifetime in seconds, or \code{NA} when the file does not say it.}
\item{type}{The record type, such as \code{"MX"}.}
\item{data}{What follows the type. The pieces of a TXT record are put together, as DNS does it.}
\item{line}{The line where the record begins.}
Places that cannot be read are left out with a warning.
}
\references{
Mockapetris, P. (1987). Domain names - implementation and specification. RFC 1035. \doi{10.17487/RFC1035}
}
\seealso{\code{\link{check_zone}}, \code{\link{compare_zones}}}
\examples{
zone <- system.file("extdata", "example.com.db", package = "zonefile")
records <- read_zone(zone)
records[, c("name", "ttl", "type", "data")]

# Where does mail go?
records$data[records$type == "MX"]

read_zone(text = "www 1h IN CNAME shops.example.net.", origin = "example.com")
}
