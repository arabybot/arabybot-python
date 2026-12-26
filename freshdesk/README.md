# ArabyBot WhatsApp for Freshdesk

An app in the ticket sidebar. The agent sends the requester a WhatsApp message: an approved template
with its values filled in, or free text within WhatsApp's 24-hour window. It then shows whether the
message was sent, delivered and read.

It has no server of its own. Its four requests, in `config/requests.json`, go to
`app.arabybot.com`, the ArabyBot account whose send key an admin entered.

| | |
|---|---|
| Read from Freshdesk | ticket number; the requester's name, mobile and phone; the agent's language |
| Sent to ArabyBot | the phone number, the template and its values or the text, and a reference holding the ticket number, all when the agent presses Send |
| Kept by Freshworks | the send key, as a secure installation parameter |
| Kept by ArabyBot | the message, in the conversation with that phone number, as long as the ArabyBot account keeps its conversations |
| On uninstall | Freshworks removes the key. Nothing was registered elsewhere, so there is nothing to undo. The key can also be revoked in ArabyBot under Developer Tools |

Questions: support@arabybot.com
