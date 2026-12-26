# whatsapp-template-lint

Finds what would get a WhatsApp message template refused, before you submit it.

It reads the JSON you send to Meta's `message_templates` endpoint and checks it against the rules Meta
publishes: lengths, variables and their samples, buttons and their order, names, languages and
categories. It runs offline, needs no access token and has no dependencies.

```
$ whatsapp-template-lint templates/
templates/sale.json:4:15: error: summer_sale en_US: the header has a formatting mark, and it would be shown as it is [header-markdown]
templates/sale.json:9:15: error: summer_sale en_US: the body ends with {{2}} [variable-edge]
templates/sale.json:16:42: error: summer_sale en_US: button 2 has 47 characters; the limit is 40 [button-label]
5 templates in 3 files: 3 errors, 0 warnings
```

## Use

```
pip install whatsapp-template-lint
whatsapp-template-lint templates/
```

Name files, or folders to look through for `.json` files. `-` reads from the standard input. A file may
hold one template, a list of them, or the answer of `GET /<WABA_ID>/message_templates` with its `data`,
so templates that are already in your account can be checked too:

```
curl -s "https://graph.facebook.com/v27.0/$WABA_ID/message_templates?limit=100" \
  -H "Authorization: Bearer $TOKEN" | whatsapp-template-lint -
```

A message that *uses* a template (with `parameters`) is not a template, and is left alone.

| Option | |
|---|---|
| `--format text\|json\|sarif` | how to write the findings |
| `--disable RULE,RULE` | rules to leave out |
| `--strict` | a warning fails the run too |
| `--rules` | list the rules |

It leaves with 1 when there is an error, with 2 when a file cannot be read, and with 0 otherwise.

### pre-commit

```yaml
repos:
  - repo: https://github.com/arabybot/whatsapp-template-lint
    rev: v1.0.0
    hooks:
      - id: whatsapp-template-lint
        files: ^templates/
```

### MegaLinter

```yaml
PLUGINS:
  - https://raw.githubusercontent.com/arabybot/whatsapp-template-lint/v1.0.0/mega-linter-plugin-whatsapp-template/whatsapp-template.megalinter-descriptor.yml
# only if you need them
WHATSAPP_TEMPLATE_LINT_ARGUMENTS: ["--disable", "desktop"]
WHATSAPP_TEMPLATE_LINT_FILTER_REGEX_INCLUDE: "(templates/)"
```

The plugin looks at the `.json` files that have a list of `components`, and puts its findings in the
SARIF report as well.

### GitHub code scanning

```yaml
- run: pip install whatsapp-template-lint
- run: whatsapp-template-lint --format sarif templates/ > templates.sarif
  continue-on-error: true
- uses: github/codeql-action/upload-sarif@v4
  with:
    sarif_file: templates.sarif
```

## Rules

An error is something Meta's pages say is not accepted. A warning is accepted, and still worth a look.

| Rule | Level | |
|---|---|---|
| `json` | error | The file is not valid JSON. |
| `name` | error | A name has lowercase letters, digits and underscores, up to 512 characters. |
| `language` | error | A language is written the way Meta writes it: en, en_US, ar, pt_BR. |
| `category` | error | A category is MARKETING, UTILITY or AUTHENTICATION. |
| `component-twice` | error | A template has one header, one body, one footer and one list of buttons. |
| `header-format` | error | A header is TEXT, IMAGE, VIDEO, GIF, DOCUMENT, LOCATION or PRODUCT. |
| `header-length` | error | A text header has up to 60 characters. |
| `header-variables` | error | A text header takes one variable. |
| `header-markdown` | error | A text header takes no formatting marks. |
| `body-missing` | error | The body is the only part a template must have. |
| `body-length` | error | A body has up to 1,024 characters. |
| `footer-length` | error | A footer has up to 60 characters. |
| `footer-variables` | error | A footer takes no variables. |
| `braces` | error | A variable stands between two pairs of braces: `{{1}}` or `{{first_name}}`. |
| `variable-name` | error | A variable is a number, or a name of lowercase letters and underscores. |
| `variable-order` | error | Numbered variables run from `{{1}}` without gaps, in order. |
| `variable-mix` | error | A text uses numbers or names, not both. |
| `variable-format` | error | Named variables need `"parameter_format": "named"`. |
| `variable-edge` | error | A body does not start or end with a variable. |
| `variable-density` | warning | Too many variables for the length of the text is a common reason for a refusal. |
| `sample` | error | Every variable needs a sample value. |
| `button-count` | error | Up to 10 buttons: 10 replies, 2 links, 1 phone number, 1 copy code. |
| `button-order` | error | Quick replies stand together, and the other buttons stand together. |
| `button-label` | error | A label has 1 to 40 characters and no variables. |
| `button-label-long` | warning | The limit was 25 characters before Meta raised it, and a longer label may be cut on a small screen. |
| `button-twice` | warning | Two buttons with the same label cannot be told apart. |
| `button-url` | error | A link has up to 2,000 characters, and one variable at its end. |
| `button-code` | error | A code to copy has up to 20 characters. |
| `desktop` | warning | Four buttons or more, or a quick reply beside another kind, cannot be read on WhatsApp Desktop. |
| `short-link` | warning | A shortened link hides where it goes. Use the full address. |
| `script` | warning | The text is not written in the script of its language. |
| `template-twice` | warning | The same name and language stand twice in these files. |

The numbers were read on 26 December 2026 from Meta's pages about
[components](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/components),
[templates](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/overview) and
[review](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-review).
When Meta changes one, please [open an issue](https://github.com/arabybot/whatsapp-template-lint/issues).

## What it cannot tell

- Whether Meta will approve the text. People and programs read it, and they judge the content too.
- Whether the category fits. Meta can move a template from utility to marketing, which changes its price.
- What is inside the cards of a carousel, a flow, or a catalogue. Those parts are passed over.

To try a text without writing JSON, there is the same check
[in the browser](https://arabybot.com/tools/whatsapp-template-checker?lang=en).

## Tests

```
PYTHONPATH=src python -m unittest discover -s tests
```

They run on Python 3.8 and 3.14, on Linux, macOS and Windows, and the plugin runs in MegaLinter itself.

Made by [ArabyBot](https://arabybot.com/?lang=en), a business messaging platform in Cairo. The code was
written with the help of Claude and is tested as described above. MIT licence. WhatsApp is a trademark of
Meta, which has nothing to do with this project.
