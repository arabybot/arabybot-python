## Write the website

Run the workflow first, then:

```bash
snakemake --reporter website --report-website-path public/rna-seq \
  --report-website-title "RNA-seq, December"
```

Upload the folder `rna-seq` to the public folder of your web server, for example with `rsync`:

```bash
rsync -rz --delete public/rna-seq/ lab@example.org:public_html/rna-seq/
```

The report is then at `https://example.org/rna-seq/`.

## Ask for a password

Basic authentication needs a second file with the password's hash. It belongs outside the public folder, and the web server has to know its full path:

```bash
export SNAKEMAKE_REPORT_WEBSITE_PASSWORD='a long password'
snakemake --reporter website --report-website-path public/rna-seq \
  --report-website-user lab \
  --report-website-htpasswd-path /home/lab/rna-seq.htpasswd
```

This writes `public/rna-seq/` and, next to it, `public/rna-seq.htpasswd`. Upload the second file to the path you named:

```bash
scp public/rna-seq.htpasswd lab@example.org:/home/lab/rna-seq.htpasswd
```

The hash is bcrypt. For more than one user, add one line per user to that file, with Apache's `htpasswd -B` or with a [htpasswd generator](https://arabyhost.com/en/tools/htpasswd-generator/) that works in the browser.

Apache and LiteSpeed read the `.htaccess` file in the folder. If the browser shows the report without asking, your host does not allow it: check this before you send the address around. nginx does not read `.htaccess`, so there the same goes into the server's configuration:

```nginx
location /rna-seq/ {
    auth_basic           "Snakemake report";
    auth_basic_user_file /home/lab/rna-seq.htpasswd;
    add_header           X-Robots-Tag "noindex, nofollow";
}
```

Use a password only over HTTPS.

## Good to know

- Results stay separate files, so large reports open faster than one large HTML file.
- `--report-website-search-engines` lets search engines list the report.
- `--report-website-stylesheet-path` adds your own stylesheet.
- The page shows the rules' code, the parameters and the paths of the results. Look at it before you make it public.
