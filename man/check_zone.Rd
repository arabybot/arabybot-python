\name{check_zone}
\alias{check_zone}
\title{Find Mistakes in DNS Zone Files}
\description{
Finds the mistakes that break web sites and mail, and says for each what to change.
}
\usage{
check_zone(file, text, origin = NULL)
}
\arguments{
\item{file, text, origin}{As in \code{\link{read_zone}}.}
}
\details{
The column \code{code} names the kind of mistake:
\describe{
\item{\code{syntax}}{An open bracket or quotation mark, a type or directive that does not exist, a value that is missing.}
\item{\code{missing-dot}}{A name that ends in the zone's name without a dot, so that DNS adds the zone once more.}
\item{\code{not-ascii}}{An international name; the message has its \code{xn--} form.}
\item{\code{cname-not-alone}}{A CNAME beside other records, a second CNAME, or one on the zone's own name.}
\item{\code{points-to-address}}{An MX, CNAME, NS or SRV record with an address where a name belongs.}
\item{\code{mx-incomplete}, \code{mx-to-cname}}{An MX record without its number or name, or one that points to a CNAME.}
\item{\code{txt-unquoted}, \code{txt-too-long}}{A text that DNS will not hold as it was meant.}
\item{\code{two-spf}, \code{spf-lookups}}{Two SPF records for one name, or more than ten DNS lookups. Lookups are counted
without asking DNS, so the number is the least that it can be.}
\item{\code{two-dmarc}, \code{dmarc-place}, \code{dmarc-syntax}}{Two DMARC records, one that is not at \code{_dmarc}, or one
that receivers ignore.}
\item{\code{duplicate}}{The same record twice.}
}
A file without findings can still be wrong: whether an address is the right one, only you know.
}
\value{
A data frame with the columns \code{file} (missing when \code{text} was given), \code{line}, \code{code} and \code{message}, and
no rows when nothing was found.
}
\seealso{\code{\link{read_zone}}}
\examples{
zone <- system.file("extdata", "example.com.db", package = "zonefile")
found <- check_zone(zone)
found[, c("line", "code")]
writeLines(strwrap(found$message, exdent = 2))

check_zone(text = "www IN CNAME example.com", origin = "example.com")$message
}
