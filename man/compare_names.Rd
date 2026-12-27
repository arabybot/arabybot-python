\name{compare_names}
\alias{compare_names}
\alias{same_name}
\title{Compare Arabic Names}
\description{
\code{compare_names()} says how alike two names are, from 0 to 1. \code{same_name()} says whether that is enough to call them
one name.
}
\usage{
compare_names(x, y, whole = FALSE)

same_name(x, y, threshold = 0.5, whole = FALSE)
}
\arguments{
\item{x, y}{Character vectors of the same length, or one of them of length 1. Each element is a single name or a full name, in
Latin or in Arabic letters.}
\item{whole}{If \code{FALSE}, words may be missing on one side: "Ahmed Hassan" fits "Ahmed Ali Hassan". If \code{TRUE},
both names must have the same number of words.}
\item{threshold}{The similarity from which two names count as the same.}
}
\details{
Each word is turned into sounds (see \code{\link{name_sounds}}) and two words are compared with a weighted edit distance. The
costs were learned from pairs of spellings in \code{\link{name_spellings}}: reading "o" for "u" costs next to nothing, reading
"m" for "n" a lot. A logistic curve turns the distance into a similarity; 0.5 is the point that separated equal and different
names best.

In a full name every word of the shorter name needs its partner in the longer one, in the same order, and the result is the
geometric mean over these words. The article ("al-", "el-", also in assimilated forms such as "Er-Rahman") does not count,
"Abd al-Rahman" and "Salah El Din" are one word, and "bin", "ibn", "ben" and "bint" are left out.

Names that differ in one long vowel only can be hard to tell apart in Latin letters: "Salem" is a common spelling of two
names. Check pairs near 0.5 by hand.
}
\value{
\code{compare_names()} gives a numeric vector, \code{same_name()} a logical one. \code{NA} in \code{x} or \code{y} gives
\code{NA}.
}
\seealso{\code{\link{match_names}} for lists of different lengths.}
\examples{
compare_names("Mohamed", c("Muhammad", "Mohammed", "Mahmoud", "Ahmed"))

same_name("Abderrahmane", "Abdul Rahman")
same_name("Youssef Chahine", "Yusuf Shahin")

# Arabic letters against Latin ones: this is the name Mohamed Salah
same_name("\u0645\u062d\u0645\u062f \u0635\u0644\u0627\u062d", "Mohammad Saleh")
same_name("\u0645\u062d\u0645\u062f \u0635\u0644\u0627\u062d", "Mohamed Salah")

same_name("Ahmed Hassan", "Ahmad Ali Hasan")
same_name("Ahmed Hassan", "Ahmad Ali Hasan", whole = TRUE)
}
