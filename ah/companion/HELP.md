## ArabyHost Domain Expiry

A button that says how many days your domains and certificates have left. It turns orange when the end comes near and red when something is wrong, so nobody finds out during the show that the event's website, the streaming page or the ticket shop went dark because a domain was not renewed.

No account and no API key are needed. Your own computer asks the public registries. [ArabyHost](https://arabyhost.com/en/), a hosting company and domain seller from Cairo, wrote this module and sees none of your names.

### Settings

- **Domains**: one on each line, up to 50. Write `example.com`, or `shop.example.com` when that is where the website is. The module finds the registered part by itself.
- **Also look at the certificate of the website**: opens one connection to port 443 of each name, the way a browser does. Switch it off for names without a website.

The module looks twice a day. When a registry does not answer, the last known date stays and the module asks again after an hour.

### Presets

Under _Days left_ there is a ready button for each domain, one for each certificate, and one for whatever ends first of all.

### Actions

- **Look now**: all names or one of them

### Feedbacks

- **Ends soon**: the end is as many days away as you choose, or fewer
- **Something is wrong now**: the domain has expired, is on hold, about to be deleted or not registered; or the certificate has expired, is not trusted or belongs to another site

### Variables

- `next_name`, `next_what`, `next_days`, `next_ends`: what ends first
- For `example.com`: `example_com_days`, `example_com_ends`, `example_com_state`
- For its certificate: `example_com_certificate_days`, `example_com_certificate_ends`, `example_com_certificate_state`

`days` is a number you can use in an expression, or `?` when there is no date.

### Good to know

- Some registries publish no end dates, for example `.de`, `.eg`, `.nl` and `.sa`. The state then says "no public date". The certificate still works.
- The date is the one in the registry. Many registrars renew a domain a few weeks before it, so a domain with automatic renewal may turn orange for a short time.
- The module connects to `data.iana.org`, to the RDAP and WHOIS servers of the registries and to the websites you wrote down, and to nothing else.

When a domain comes close to its end, [renew it or move it to another registrar](https://arabyhost.com/en/domains/). When it is already too late, read [what happens to an expired domain](https://arabyhost.com/en/guides/domain-expired-what-happens/).
