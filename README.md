# ClamAV upload check for WordPress

Asks your own ClamAV about every file that visitors and users send to WordPress, before any plugin sees it. An infected file is deleted, and its sender reads why it was not accepted.

- **One file.** No settings page, no database table, no account anywhere. Files go to your clamd and nowhere else.
- **Every form.** The files of a request are checked before plugins load, so Contact Form 7, a shop's upload field or your own code need no change. An infected file reaches them as an upload that failed.
- **Every other door too:** the media library, plugin and theme ZIPs, the REST API with a form or a raw body, XML-RPC, and files WordPress fetches from an address.
- **No silent failure.** Tools > Site Health says whether clamd answers, with its version and the date of its signatures. A file that cannot be checked is refused, unless you decide otherwise.

Guide with every step: [Scan WordPress uploads for viruses with ClamAV](https://arabyhost.com/en/guides/wordpress-clamav-upload-scan/), also [in Arabic](https://arabyhost.com/guides/wordpress-clamav-upload-scan/).

## Install

You need a server where clamd runs (`sudo apt install clamav-daemon`), PHP 7.4 or newer and WordPress 6.0 or newer. ClamAV's documentation recommends 3 GB of memory or more.

Copy [`clamd-upload-check.php`](clamd-upload-check.php) into `wp-content/mu-plugins`, and create the folder if it is not there. WordPress then loads it before all plugins, and nobody can switch it off from the dashboard. It also works as an ordinary plugin in `wp-content/plugins`.

Then open Tools > Site Health, and upload the [EICAR test file](https://www.eicar.org/download-anti-malware-testfile/), which is harmless and which every scanner finds.

## Settings

Two lines for `wp-config.php`, both optional:

```php
// Where clamd listens. Without it the usual sockets are tried, then tcp://127.0.0.1:3310.
define( 'CLAMD_ADDRESS', 'unix:///run/clamav/clamd.ctl' );

// Accept files that could not be checked, because clamd is off or the file is longer than its StreamMaxLength.
define( 'CLAMD_WHEN_UNSURE', 'allow' );
```

clamd has no password. When it runs on another machine, keep its port open to your web server only.

## For developers

An action runs for each file that was infected or could not be checked:

```php
add_action( 'clamd_upload_check_result', function ( $name, $infected, $reason, $allowed ) {
	// $reason: what ClamAV found, or why it could not look.
}, 10, 4 );
```

In a form handler of your own, an infected file has the error `UPLOAD_ERR_EXTENSION` (8) and no `tmp_name`.

## What it does not do

- It does not look at files that arrive over FTP, SSH or a control panel, or at files that are already there.
- Uploaders that cut a file into pieces and join them later: only the pieces are checked.
- ClamAV knows what is in its signatures. A new virus, or a ZIP with a password, passes as clean.
- It is not for shared hosting, where an account cannot run clamd.

## Tests

`bash tests/e2e.sh 8.5` installs a real WordPress and a real clamd on an Ubuntu machine made for it, and sends clean and infected files through each of the doors above, a Contact Form 7 form among them. GitHub runs it on PHP 7.4 and 8.5 with every change and once a week with the newest WordPress.

Made by [ArabyHost](https://arabyhost.com/en/). GPL-2.0-or-later. ClamAV is a trademark of Cisco Systems, Inc.; this project is not affiliated with it.
