library(zonefile)
head <- paste0("$ORIGIN example.com.\n$TTL 3600\n@ IN SOA ns1.example.net. admin.example.com. 1 7200 3600 1209600 3600\n",
               "@ IN NS ns1.example.net.\n@ IN NS ns2.example.net.\n")
clean <- function(lines, prefix = head, ...) {
  f <- check_zone(text = paste0(prefix, lines, "\n"), ...)
  if (nrow(f)) { cat(lines, "\n"); print(f); stop("should be clean") }
}
# exactly one mistake, with these words in its sentence; line 1 is the first of 'lines'
mistake <- function(lines, line, code, words, prefix = head, ...) {
  f <- check_zone(text = paste0(prefix, lines, "\n"), ...)
  at <- line + if (nzchar(prefix)) 5L else 0L
  if (nrow(f) != 1 || f$line != at || f$code != code || !grepl(words, f$message, fixed = TRUE)) { cat(lines, "\n"); print(f); stop("expected ", code, ": ", words) }
}
includes <- function(n) paste0("include:s", n, ".example.net", collapse = " ")
times <- function(x, n) strrep(x, n)

# whole files
stopifnot(nrow(check_zone("zones/good.zone")) == 0, nrow(check_zone("zones/cpanel.zone")) == 0)
text <- readLines("zones/mistakes.zone", encoding = "UTF-8")
want <- do.call(rbind, lapply(grep("; expect: [a-z, -]+$", text), function(i) data.frame(line = i, code = strsplit(sub(".*; expect: ", "", text[i]), ", ")[[1]])))
got <- check_zone("zones/mistakes.zone")
stopifnot(nrow(want) == 23, identical(got$line, as.integer(want$line)), identical(got$code, want$code))

# the missing dot
mistake("@ MX 10 mail.example.com", 1, "missing-dot", "\u201cmail.example.com\u201d as mail.example.com.example.com. End it with a dot: \u201cmail.example.com.\u201d")
mistake("www CNAME Example.com", 1, "missing-dot", "example.com.example.com")
mistake("www.example.com A 192.0.2.1\n A 192.0.2.2", 1, "missing-dot", "www.example.com.example.com")
mistake("$ORIGIN shop.example.com.\nwww CNAME www.example.com", 2, "missing-dot", "www.example.com.shop.example.com")
clean("www CNAME myexample.com\nexample.com.au CNAME example.net.")
clean("@ A 192.0.2.1\nwww CNAME @", "")
mistake("www CNAME example.com", 1, "missing-dot", "", "", origin = "example.com")

# names that are not ASCII
mistake("www CNAME \u0645\u0648\u0642\u0639.\u0645\u0635\u0631.", 1, "not-ascii", "Write \u201cxn--4gbrim.xn--wgbh1c.\u201d instead")
mistake("\u0645\u062a\u062c\u0631 A 192.0.2.1", 1, "not-ascii", "xn--pgbep1f")
mistake("b\u00fccher A 192.0.2.1", 1, "not-ascii", "xn--bcher-kva")
mistake(paste0(times("\u0645", 63), " A 192.0.2.1"), 1, "not-ascii", "too long")

# CNAME, MX, addresses
mistake("www CNAME example.net.\nwww TXT x\nwww A 192.0.2.1", 1, "cname-not-alone", "www.example.com has a CNAME and also TXT, A.")
mistake("www CNAME example.net.\nwww CNAME example.org.", 2, "cname-not-alone", "on line 6 already")
mistake("@ CNAME example.net.", 1, "cname-not-alone", "zone's own name")
clean("www CNAME example.net.\nwww RRSIG CNAME 13 3 60 20270101000000 20261201000000 1 example.com. AAAA")
mistake("www CNAME example.net.\nwww A 192.0.2.1", 1, "cname-not-alone", "www has a CNAME", "")
mistake("@ MX 10 192.0.2.1", 1, "points-to-address", "Give 192.0.2.1 a name with an A record")
mistake("@ MX 10 2001:db8::1", 1, "points-to-address", "AAAA record")
mistake("www CNAME 192.0.2.1", 1, "points-to-address", "Use an A record for 192.0.2.1.")
mistake("@ MX mail.example.net.", 1, "mx-incomplete", "a number and a name")
mistake("@ MX 10", 1, "mx-incomplete", "a number and a name")
mistake("@ MX 10 mail\nmail CNAME host.example.net.", 1, "mx-to-cname", "Write \u201chost.example.net.\u201d here, or give mail.example.com its own A record.")
mistake("@ MX 10 mail\nmail CNAME host", 1, "mx-to-cname", "Write \u201chost\u201d here, or give mail its own", "")
clean("@ MX 0 .")

# duplicates
mistake("www A 192.0.2.1\nWWW 3600 IN A 192.0.2.1", 2, "duplicate", "on line 6 already")
mistake("@ MX 10 mail\n@ MX 10 mail.example.com.", 2, "duplicate", "The same MX record")
mistake("@ TXT \"v=spf1 -all\"\n@ TXT \"v=spf1 -all\"", 2, "duplicate", "The same TXT record")
clean("www TXT a\nwww TXT A\nwww A 192.0.2.1\nwww A 192.0.2.2")

# texts
mistake("_dmarc TXT v=DMARC1; p=none", 1, "txt-unquoted", "DNS holds only \u201cv=DMARC1\u201d")
mistake("@ TXT v=spf1 mx -all", 1, "txt-unquoted", "joined without spaces")
mistake(paste0("@ TXT \"", times("x", 256), "\""), 1, "txt-too-long", "this one has 256")
mistake(paste0("@ TXT (\n\"", times("x", 255), "\"\n\"", times("\u0645", 128), "\" )"), 3, "txt-too-long", "this one has 256")
clean(paste0("@ TXT \"", times("\\217", 255), "\""))
clean("@ TXT google-site-verification=abc ; from the console")

# SPF
mistake("@ TXT \"v=spf1 mx -all\"\n@ TXT \"V=SPF1 a -all\"", 2, "two-spf", "example.com has an SPF record on line 6 already")
clean("@ TXT \"v=spf1 mx -all\"\nnews TXT \"v=spf1 a -all\"\n@ TXT \"v=spf10\"")
clean(sprintf("@ TXT \"v=spf1 %s \" \"%s -all\"", includes(1:5), includes(6:10)))
mistake(sprintf("@ TXT \"v=spf1 mx %s \" \"%s -all\"", includes(1:5), includes(6:10)), 1, "spf-lookups", "at least 11")
mistake(sprintf("@ TXT \"v=spf1 a:x.example.net/24 ?mx//64 ptr exists:%%{i}.example.net \" \"%s -all\"", includes(1:7)), 1, "spf-lookups", "at least 11")
inner <- sprintf("_spf TXT \"v=spf1 %s ~all\"", includes(1:6))
mistake(paste0("@ TXT \"v=spf1 a mx exists:x.example.net include:_spf.example.com. include:o.example.net -all\"\n", inner), 1, "spf-lookups", "at least 11")
mistake(paste0("@ TXT \"v=spf1 a mx exists:x.example.net include:o.example.net redirect=_spf.example.com\"\n", inner), 1, "spf-lookups", "at least 11")
clean("@ TXT \"v=spf1 include:example.com -all\"")
clean("a TXT \"v=spf1 include:b.example.com -all\"\nb TXT \"v=spf1 include:a.example.com -all\"")
wide <- paste0("s", 1:20, " TXT \"v=spf1 ", vapply(1:20, function(n) times(paste0("include:s", n + 1, ".example.com "), 9), ""), "-all\"", collapse = "\n")
stopifnot(grepl("at least 100 ", check_zone(text = paste0(head, wide))$message[1]))
clean(sprintf("@ TXT \"v=spf1 %s -all \" \"%s\"", includes(1:6), includes(7:12)))
clean(sprintf("@ TXT \"v=spf1 %s \" \"%s -all redirect=x.example.net\"", includes(1:5), includes(6:10)))

# DMARC
mistake("@ TXT \"v=DMARC1; p=none\"", 1, "dmarc-place", "at _dmarc.example.com, not at example.com.")
mistake("dmarc TXT \"v=DMARC1; p=none\"", 1, "dmarc-place", "at _dmarc.example.com, not at dmarc.example.com.")
mistake("@ TXT \"v=DMARC1; p=none\"", 1, "dmarc-place", "at _dmarc, not at @.", "")
clean("example.org._report._dmarc TXT \"v=DMARC1;\"\n* TXT \"v=DMARC1; p=reject\"")
mistake("_dmarc TXT \"v=DMARC1; p=none\"\n_dmarc TXT \"v=DMARC1; p=reject\"", 2, "two-dmarc", "has a DMARC record on line 6 already")
clean("_dmarc TXT \"v=DMARC1; p=reject; sp=none; np=Reject; adkim=s; fo=1:d:s; t=y; rua=mailto:a@example.com!10m,mailto:b@example.net;\"")
clean("_dmarc TXT \"V = DMARC1;p=none\"")
bad <- c("v=dmarc1; p=none" = "in exactly these letters", "p=none; v=DMARC1" = "Begin it with v=DMARC1",
  "v=DMARC1; p=block" = "\u201cp=block\u201d is not a policy", "v=DMARC1; p=none; P=reject" = "\u201cp\u201d is there twice",
  "v=DMARC1; p=none; sp none" = "\u201csp none\u201d has no value", "v=DMARC1; sp=none" = "The policy is missing",
  "v=DMARC1; p=none; rua=mailto:a@example.com, b@example.com" = "Write rua=mailto:b@example.com.", "v=DMARC1; p=none; ruf=" = "Write ruf=mailto:")
for (text in names(bad)) mistake(sprintf("_dmarc TXT \"%s\"", text), 1, "dmarc-syntax", bad[[text]])

# what cannot be read
mistake("www A 192.0.2.1 )", 1, "syntax", "closes nothing")
mistake("www TXT (\n \"one\"", 1, "syntax", "never closed")
mistake("www TXT \"one\nmail A 192.0.2.1", 1, "syntax", "closing quotation mark")
mistake("www IN ADRESS 192.0.2.1", 1, "syntax", "\u201cADRESS\u201d is not a record type.")
mistake(" www IN A 192.0.2.1", 1, "syntax", "remove it if this is a name")
mistake("www IN", 1, "syntax", "type is missing")
mistake("www IN A", 1, "syntax", "Nothing follows")
mistake("$ORGIN example.com.", 1, "syntax", "$ORGIN")
mistake("$TTL soon", 1, "syntax", "$TTL")
mistake("$ORIGIN", 1, "syntax", "$ORIGIN")
clean("www IN TYPE65280 \\# 4 0A000001\n$INCLUDE other.zone\n$GENERATE 1-5 host$ A 192.0.2.$")
mistake("  A 192.0.2.1", 1, "syntax", "there is none", "")
mistake("www \u0663 A 192.0.2.1", 1, "syntax", "\u201c\u0663\u201d is not a record type.")

# lines in Latin-1 between lines in UTF-8, as one text and as a file
old <- c(charToRaw(paste0(head, "b")), as.raw(0xfc), charToRaw("cher A 192.0.2.1\n"), charToRaw(enc2utf8("\u0645\u062a\u062c\u0631 A 192.0.2.1\n")))
f <- check_zone(text = rawToChar(old))
if (!identical(f$line, 6:7)) { print(f); print(Encoding(f$message)); print(l10n_info()) }
stopifnot(identical(f$line, 6:7), all(f$code == "not-ascii"), grepl("xn--bcher-kva", f$message[1], fixed = TRUE), grepl("xn--pgbep1f", f$message[2], fixed = TRUE))
# the same lines one by one, and marked as Latin-1
marked <- c(strsplit(head, "\n")[[1]], "b\u00fccher A 192.0.2.1")
marked[6] <- iconv(marked[6], "UTF-8", "latin1")
stopifnot(identical(check_zone(text = marked)$message, f$message[1]))
path <- tempfile(fileext = ".zone")
writeBin(old, path)
stopifnot(identical(check_zone(path)$message, f$message))
unlink(path)

# no cut makes it fall
odd <- "\n\\ \"\\\n( ) ;\n$ORIGIN\n@\n@ TXT \"\"\n@ CAA 0\n@ SRV\n@ SOA\n_dmarc TXT \";;=;\"\n_dmarc TXT \"=\"\n_dmarc TXT \"\"\n.. A .\n@ MX 1 ..\n@ MX .\n@ IN SPF\n\u0645\u062a\u062c\u0631 A \u0645\u0635\u0631\n"
raw <- charToRaw(enc2utf8(paste0(paste(readLines("zones/good.zone", encoding = "UTF-8"), collapse = "\n"), odd)))
for (at in seq(1, length(raw), 7)) for (part in list(raw[1:at], raw[at:length(raw)])) {
  f <- check_zone(text = rawToChar(part))
  z <- suppressWarnings(read_zone(text = rawToChar(part)))
  stopifnot(is.data.frame(f), is.data.frame(z))
}
