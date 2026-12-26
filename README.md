# WordPress guard for Caddy

A WordPress site gets many requests that no visitor made: bots that try passwords on `wp-login.php`, call `xmlrpc.php`, and look for a forgotten `.env` file or a copy of `wp-config.php`. Each of them starts PHP, and often the database. This Caddy module answers them before PHP starts.

```caddyfile
example.com {
	root * /var/www/wordpress
	wordpress_guard
	php_fastcgi unix//run/php/php-fpm.sock
	file_server
}
```

It works the same in front of a WordPress behind `reverse_proxy`. It needs no plugin inside WordPress, no database and no account.

## What it stops

| Request | Answer | Turn it off with |
|---|---|---|
| `xmlrpc.php`, in any folder and any spelling of the path | `403` | `off xmlrpc` |
| PHP files in `wp-content/uploads`, and the folders there, because `php_fastcgi` would run an `index.php` in them | `403` | `off uploads_php` |
| `.env`, `.git`, `.htaccess` and other hidden files except `.well-known`, copies of `wp-config.php`, `debug.log`, database dumps such as `backup.sql.gz` | `403` | `off private_files` |
| `?author=1` and `/wp-json/wp/v2/users` from visitors who are not signed in: they give away usernames | `403` | `off user_lists` |
| A sign-in, after 10 failed ones from the same address in 10 minutes | `429`, with the time to wait in English or Arabic | `login_attempts 0` |

A right password is not counted. The module reads from WordPress's answer whether the sign-in worked, so an office where thirty people sign in from one address does not lock itself out.

## Install

Build Caddy with [xcaddy](https://github.com/caddyserver/xcaddy):

```
xcaddy build --with github.com/arabyhost/caddy-wordpress-guard
```

Or in Docker:

```dockerfile
FROM caddy:2-builder AS builder
RUN xcaddy build --with github.com/arabyhost/caddy-wordpress-guard

FROM caddy:2
COPY --from=builder /usr/bin/caddy /usr/bin/caddy
```

It needs Caddy 2.11.9 or newer.

On a site that is already busy, begin with `report_only`. Nothing is refused, and the log shows what would have been.

## Settings

```caddyfile
example.com {
	root * /var/www/wordpress
	wordpress_guard {
		login_attempts 20
		login_window   15m
		login_paths    my-account
		login_allow    203.0.113.0/24
		xmlrpc_allow   192.0.2.10
		off            user_lists
		report_only
	}
	php_fastcgi unix//run/php/php-fpm.sock
	file_server
}
```

| Name | Default | |
|---|---|---|
| `login_attempts <number>` | `10` | Failed sign-ins one address may make. `0` is no limit |
| `login_window <duration>` | `10m` | When the count starts again |
| `login_paths <paths...>` | | Other sign-in pages to count beside `wp-login.php`, such as `my-account` in WooCommerce |
| `login_allow <ranges...>` | | Addresses without a sign-in limit |
| `xmlrpc_allow <ranges...>` | | Addresses that may still use `xmlrpc.php` |
| `off <rules...>` | | `xmlrpc`, `uploads_php`, `private_files`, `user_lists` |
| `report_only` | off | Refuses nothing, and writes to the log |

A range is an address, a CIDR such as `203.0.113.0/24`, or `private_ranges`. The names are the same in JSON, where the handler is `wordpress_guard`:

```json
{
	"handler": "wordpress_guard",
	"login_attempts": 20,
	"login_window": "15m",
	"off": ["user_lists"]
}
```

`wordpress_guard` runs before `basic_auth` and after the rewrites. In a `route` block it runs where you write it. A refusal is an ordinary Caddy error, so `handle_errors` can give it your own page.

## Good to know

- **Behind Cloudflare or a load balancer**, set Caddy's [`trusted_proxies`](https://caddyserver.com/docs/caddyfile/options#trusted-proxies). Without it all visitors have the address of the proxy, and share one count.
- **Jetpack and the old mobile apps** use `xmlrpc.php`. Add their addresses to `xmlrpc_allow`, or write `off xmlrpc`.
- **Author pages without pretty permalinks** have the address `?author=1`. Such a site needs `off user_lists`.
- **WooCommerce**: with `my-account` in `login_paths`, every form sent on that page counts, saving an address included. Choose a higher number.
- An IPv6 visitor is counted by their /64, because they can change the rest of the address at will.
- The counts are in the memory of one Caddy process. They start again when Caddy restarts or loads a new configuration.
- Modules such as [caddy-fail2ban](https://github.com/Javex/caddy-fail2ban) block addresses that another program put on a list. This one needs no other program, and forgets a count by itself.
- This is one layer. It does not replace updates, good passwords and backups, and it does not look inside uploaded files. The rest is in [how to secure a WordPress site](https://arabyhost.com/en/guides/secure-wordpress/).

## Tests

Every push builds the newest Caddy with the module and puts it in front of a real WordPress with PHP-FPM and MariaDB: `test/run.sh`.

## Licence

MIT. Made by [ArabyHost](https://arabyhost.com/en/), a web hosting company for Egypt and the Arab world. The module works on any server, and is not made by WordPress or the Caddy project.
