set -x
rm -rf src && mkdir src && for f in DESCRIPTION NAMESPACE LICENSE NEWS.md R man tests vignettes inst .Rbuildignore; do cp -r "$f" src/; done
R CMD build src || exit 1
R CMD check --as-cran $([ "$RUNNER_OS" = Linux ] && command -v pdflatex > /dev/null || echo --no-manual) zonefile_*.tar.gz; S=$?
cat zonefile.Rcheck/tests/*.fail 2>/dev/null; tail -5 zonefile.Rcheck/00install.out
R CMD INSTALL zonefile_*.tar.gz > /dev/null 2>&1
cat > ../t.R <<'R'
library(zonefile)
big <- c("$ORIGIN example.com.", "$TTL 60", "@ SOA a. b. 1 2 3 4 5", sprintf("host%d A 192.0.2.%d", 1:20000, rep(1:200, 100)))
t <- system.time(z <- read_zone(text = big)); u <- system.time(f <- check_zone(text = big))
cat("TIME 20000 records: read", round(t[["elapsed"]], 1), "s, check", round(u[["elapsed"]], 1), "s,", nrow(z), nrow(f), "\n")
R
Rscript ../t.R
mkdir -p vig; cp zonefile.Rcheck/zonefile/doc/*.html zonefile.Rcheck/zonefile-manual.pdf vig/ 2>/dev/null
exit $S
