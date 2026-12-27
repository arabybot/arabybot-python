# zonefile

An R package that reads DNS zone files into data frames, finds the mistakes that break web sites and mail, and lists what
changed between two versions.

```r
library(zonefile)

files <- list.files("/var/named", pattern = "\\.db$", full.names = TRUE)
zones <- read_zone(files, origin = "file")

# Which domains still point to the old server?
subset(zones, type == "A" & data == "203.0.113.10")

# What is wrong, and what to change?
check_zone(files, origin = "file")

# What is missing at the new provider?
compare_zones(read_zone("old/example.com.db"), read_zone("new/example.com.db"))
```

It needs R 4.1 or newer and no other package, and it asks no DNS server. The vignette, `vignette("zones", package = "zonefile")`,
goes through these questions one by one.

The same checks for a single file, in the browser: [Zone file checker](https://arabyhost.com/en/tools/zone-file-checker/).

MIT licence. By [ArabyHost](https://arabyhost.com/en/).
