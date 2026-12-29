# snakemake-report-plugin-website

[![Tests](https://github.com/arabyhost/snakemake-report-plugin-website/actions/workflows/tests.yml/badge.svg)](https://github.com/arabyhost/snakemake-report-plugin-website/actions/workflows/tests.yml)

A report plugin for [Snakemake](https://snakemake.github.io) 9.12 or newer.

This plugin writes the Snakemake report as a folder that any web server can show. Upload the folder, and your colleagues open an address instead of downloading and unpacking a ZIP file.

- The report looks and works like Snakemake's own, because Snakemake itself writes it.
- It can ask visitors for a user name and a password.
- Search engines are asked to stay away, unless you want them to find the report.
- The next report replaces the old one in the same folder, and nothing that the plugin did not write itself.

The plugin is made by [ArabyHost](https://arabyhost.com/en/), a web hosting company. The folder works with every host, and with a web server of your institute.

## Install

```bash
pip install snakemake-report-plugin-website
```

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

## License

MIT
