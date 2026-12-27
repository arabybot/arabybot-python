\name{zonefile-package}
\alias{zonefile-package}
\alias{zonefile}
\docType{package}
\title{Read, Check and Compare DNS Zone Files}
\description{
A zone file holds the DNS records of a domain. Name servers such as 'BIND', 'NSD' and 'Knot' keep them on disk, and most DNS
providers and hosting panels export them. This package reads them into data frames, finds the mistakes that break web sites
and mail, and lists what changed between two versions.
}
\details{
\code{\link{read_zone}} gives one row per record, \code{\link{check_zone}} one row per mistake, and
\code{\link{compare_zones}} one row per difference. All three work on files and texts alone: no DNS server is asked, and nothing
leaves your computer.
}
\references{
The same checks for a single file, in the browser: \url{https://arabyhost.com/en/tools/zone-file-checker/}
}
\keyword{package}
