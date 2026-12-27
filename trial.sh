set -x
mkdir -p data; Rscript data-raw/make.R && ls -la data
rm -rf src && mkdir src && for f in DESCRIPTION NAMESPACE LICENSE NEWS.md R man data tests vignettes inst .Rbuildignore; do cp -r "$f" src/; done
R CMD build src || exit 1
R CMD check --as-cran $([ "$RUNNER_OS" = Linux ] && command -v pdflatex > /dev/null || echo --no-manual) arabicnames_*.tar.gz; S=$?
cat arabicnames.Rcheck/tests/*.fail 2>/dev/null; cat arabicnames.Rcheck/00install.out | tail -5
R CMD INSTALL arabicnames_*.tar.gz > /dev/null 2>&1
Rscript -e 'library(arabicnames); set.seed(1); d <- name_spellings$latin; n <- paste(sample(d, 2000), sample(d, 2000)); t <- system.time(m <- match_names(n[1:500], sample(n))); cat("TIME 500 x 2000 names:", round(t[["elapsed"]], 1), "s, found themselves:", mean(m$similarity > 0.999), "\n")'
mkdir -p vig; cp arabicnames.Rcheck/arabicnames/doc/*.html arabicnames.Rcheck/arabicnames-manual.pdf vig/ 2>/dev/null
exit $S
