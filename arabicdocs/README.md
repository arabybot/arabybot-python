# Arabic documents for Dolibarr

Right-to-left invoices, customer orders and proposals for [Dolibarr ERP CRM](https://www.dolibarr.org), with the total
written in Arabic words.

Dolibarr's screens are already right to left in Arabic. Its PDF files are not: the columns stay in their English order,
some headings run into each other, and the words of an Arabic item name come out in reversed order, so
"ورق تصوير" is printed as "تصوير ورق". This module puts that right.

## What it does

- **Three templates**, `arabic`, `arabic_proposal` and `arabic_order`. They are the stock `sponge`, `cyan` and
  `eratosthene` templates seen in a mirror: the logo and your company on the right, the item column first, the totals
  on the left. Everything the stock templates print is still there, because the stock templates do the printing.
- **The total in words**: `4389.50` EGP becomes "فقط أربعة آلاف وثلاثمئة وتسعة وثمانون جنيهًا مصريًا وخمسون قرشًا لا غير".
  It knows 19 currencies, among them all the Gulf ones, with their own fractions: 100 halalas, 1,000 fils, 1,000 baisas.
- **E-mail addresses and phone numbers** inside Arabic text keep their order: `info@example.com` is no longer printed as
  `com.example@info`.
- **Item names in every other PDF template** keep their word order too, through Dolibarr's hook for item lines.
- **A customer who reads French or English** gets the stock template, unchanged.


## What it does not do

It does not send invoices to a tax authority. The QR code for Saudi simplified invoices is Dolibarr's own option
(`INVOICE_ADD_ZATCA_QR_CODE`) and works in these templates as well.

## Licence

GPL-3.0-or-later. Made by [ArabyHost](https://arabyhost.com), web hosting in Arabic for Egypt and the Arab world.
Questions: support@arabyhost.com
