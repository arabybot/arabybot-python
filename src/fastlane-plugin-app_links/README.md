# fastlane-plugin-app_links

[![fastlane Plugin Badge](https://rawcdn.githack.com/fastlane/fastlane/master/fastlane/assets/plugin-badge.svg)](https://rubygems.org/gems/fastlane-plugin-app_links)

Checks before a release that the links of your website will open the app. Two files on the website decide it: `assetlinks.json` for Android App Links and `apple-app-site-association` for iOS Universal Links. When one of them is missing, redirected or out of date, nothing fails: people tap a link and land in the browser.

```bash
fastlane add_plugin app_links
```

## Example

```ruby
lane :release do
  check_app_links(
    domains: ["example.com", "www.example.com"],
    package_name: "com.example.shop",
    fingerprints: ["14:6D:E9:83:C5:73:06:50:D8:EE:B9:95:2F:34:FC:64:16:A0:83:42:E6:1D:BE:A8:8A:04:96:B2:3F:CF:44:E5"],
    app_ids: ["ABCDE12345.com.example.shop"]
  )
  # build and upload
end
```

What a wrong website looks like in the log:

```
https://example.com/.well-known/assetlinks.json: it redirects to https://www.example.com/.well-known/assetlinks.json, and phones do not follow that
https://www.example.com/.well-known/assetlinks.json: the certificate 14:6D:E9:83… is not in it for com.example.shop
https://www.example.com/.well-known/apple-app-site-association: the website answered HTTP 404, so the file is missing
```

## What it checks

Both files are read from the live website the way a phone reads them, over https and without following a redirect.

| | Android | iOS |
| --- | --- | --- |
| The file is there, without a redirect, with a valid certificate | yes | yes |
| It is valid JSON | yes | yes |
| It is sent as `application/json` | yes | not needed |
| It is no larger than 128 KB | not needed | yes |
| It names your app for opening links | the package name and each certificate | each app ID, in the old and the new form of the file |

It does not check which paths your app takes, and phones keep a copy of the file for a while, so a repaired website may need up to a day to have an effect.

## Options

| Option | Environment variable | What it is |
| --- | --- | --- |
| `domains` | `APP_LINKS_DOMAINS` | The domains whose links open the app. `www.example.com` and `example.com` are two |
| `package_name` | `APP_LINKS_PACKAGE_NAME` | The Android package name |
| `fingerprints` | `APP_LINKS_FINGERPRINTS` | SHA-256 certificate fingerprints that have to be listed. With Play App Signing this is the app signing key in Play Console, not your upload key: mixing them up is the usual reason for a link that works in testing only |
| `app_ids` | `APP_LINKS_APP_IDS` | The iOS app IDs: team ID, a dot, bundle ID |
| `timeout` | `APP_LINKS_TIMEOUT` | How many seconds to wait for the website. 15 by default |
| `fail_on_error` | `APP_LINKS_FAIL_ON_ERROR` | Stop the lane when something is wrong. On by default |

Give `package_name`, `app_ids` or both. The action returns a hash with the list of problems for each domain.

## Repairing the website

On Apache and LiteSpeed, which most shared hosting uses, these lines in the `.htaccess` file of the website send both files with the right type:

```apache
<FilesMatch "^(assetlinks\.json|apple-app-site-association)$">
  ForceType application/json
</FilesMatch>
```

When a redirect gets in the way, for example from `example.com` to `www.example.com`, leave the folder out of it by putting this before the redirect rules:

```apache
RewriteEngine On
RewriteRule ^\.well-known/ - [L]
```

The [.htaccess checker](https://arabyhost.com/en/tools/htaccess-checker/) finds mistakes in the file before you upload it. Made by [ArabyHost](https://arabyhost.com/en/); works with every host.

MIT license.
