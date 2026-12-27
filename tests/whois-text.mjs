// Real answers of country registries (the lines around the date), and what must be read out of them
import { text, day } from '../ah/bin/registry.js';
const cases = [
  ['tr', '** Domain Name: google.com.tr\nDomain Status: Active\n\n** Registrar:\nNIC Handle\t\t: tel89-metu\nExpires on..............: 2027-Aug-22.', '2027-08-22', ''],
  ['jp', '[ドメイン名]                    GOOGLE.JP\n\n[有効期限]                      2027/05/31\n[状態]                          Active\n[最終更新]                      2026/06/01 01:05:03 (JST)', '2027-05-31', ''],
  ['jp', 'a. [ドメイン名]                 GOOGLE.CO.JP\n[状態]                          Connected (2027/03/31)\n[最終更新]                      2026/04/01 01:02:00 (JST)', '2027-03-31', ''],
  ['jp', '[Expires on]                    2027/05/31\n[Status]                        Active', '2027-05-31', ''],
  ['il', 'domain:       google.co.il\nvalidity:     05-06-2027\nstatus:       Transfer Locked\nregistrar name: Domain The Net Technologies Ltd\nregistrar info: https://www.domainthenet.com', '2027-06-05', 'Domain The Net Technologies Ltd'],
  ['hk', 'Expiry Date: 09-11-2027 \nRegistrar Name: MARKMONITOR INC.\nRegistrar Contact Information: Email: a@b.example', '2027-11-09', 'MARKMONITOR INC.'],
  ['tw', '   Domain Status: clientUpdateProhibited\n   Record expires on 2027-11-09 00:00:00 (UTC+8)\n\nRegistration Service Provider: Markmonitor, Inc.', '2027-11-09', ''],
  ['th', 'Registrar:                  THNIC\nStatus:                     ACTIVE\nUpdated date:               11 Sep 2026\nExp date:                   07 Oct 2027', '2027-10-07', 'THNIC'],
  ['ua', '% FOR INFORMATION ABOUT THE REGISTRANT OF THE DOMAIN NAME, YOU SHOULD CONTACT THE REGISTRAR.\nexpires:          2027-12-04 00:00:00+02\n% Registrar:\n% ==========\nregistrar:        ua.markmonitor', '2027-12-04', 'ua.markmonitor'],
  ['kz', 'Expiration date........: 2027-06-06 19:00:00 (GMT+0:00)\nRegistrar created......: KAZNIC\nCurrent Registrar......: KAZNIC', '2027-06-06', 'KAZNIC'],
  ['rs', 'Expiration date: 10.03.2027 12:31:19\nRegistrar: Webglobe d.o.o.', '2027-03-10', 'Webglobe d.o.o.'],
  ['ee', 'expire:     2027-11-09\n\nRegistrar:\nname:       MarkMonitor Inc.', '2027-11-09', ''],
  ['sk', 'Valid Until:                  2027-07-24\nAuthorised Registrar:         MARK-0292\nRegistrar:                    MARK-0292', '2027-07-24', 'MARK-0292'],
  ['br', 'created:     19990518 #162310\nexpires:     20270518\nstatus:      published', '2027-05-18', ''],
  ['ve', 'registrar:    NIC-VE\nexpire:       07.05.2027', '2027-05-07', 'NIC-VE'],
  ['bd', 'Expiry Date: 06/10/2027\nStatus: success', '2027-10-06', ''],
  ['uz', '   Registrar: Tomas\n   Updated Date: 28-Apr-2026\n   Expiration Date: 01-May-2027', '2027-05-01', 'Tomas'],
  ['is', 'expires:      May 22 2027', '2027-05-22', ''],
  ['sn', "Date d'expiration:             2027-12-31T12:00:00Z\nRegistrar:                     MARKMONITOR Inc.", '2027-12-31', 'MARKMONITOR Inc.'],
  ['io', 'Registrar WHOIS Server: whois.markmonitor.com\nRegistrar URL: http://www.markmonitor.com\nRegistry Expiry Date: 2027-03-08T21:12:44Z\nRegistrar Registration Expiration Date:\nRegistrar: MarkMonitor Inc.\nRegistrar IANA ID: 292', '2027-03-08', 'MarkMonitor Inc.'],
  ['be', 'Status:\tNOT AVAILABLE\n\nRegistrar Technical Contacts:\n\tOrganisation:\tMarkMonitor Inc.\n\nRegistrar:\n\tName:\tMarkMonitor Inc.', '-', ''],
  ['dz', 'Registrar:      wissal\nExpiry Date:    N/A', '-', 'wissal'],
  ['gg', 'Registrar:\n     MarkMonitor Inc.\nRegistration status:\n     Registered until cancelled', '-', ''],
  ['xx', 'Expiry Date: 05-06-2027', '-', ''],
];
let right = 0, wrong = 0;
for (const [ending, said, date, registrar] of cases) {
  const a = text(said, ending), got = a.ends ? new Date(a.ends).toISOString().slice(0, 10) : '-';
  if (got === date && a.registrar === registrar) right++; else { wrong++; console.log('WRONG', ending, got, 'not', date, '|', a.registrar, 'not', registrar); }
}
console.log(right, 'right', wrong, 'wrong'); process.exitCode = wrong ? 1 : 0;
