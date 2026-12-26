# Nix packages of ArabyBot

Our open-source programs, packaged for Nix and listed in [NUR](https://github.com/nix-community/NUR), the Nix User Repository.

| Package | What it is |
| --- | --- |
| `araby-pixel` | [Pixel typeface](https://arabybot.com/tools/arabic-pixel-font?lang=en) whose Arabic letters join, with Latin letters |
| `franco-arabic` | [Franco Arabic to Arabic script](https://arabybot.com/tools/franco-to-arabic?lang=en) on the command line, offline |
| `nagios-whatsapp` | [Notifications of Nagios, Naemon and Icinga on WhatsApp](https://arabybot.com/integrations/nagios?lang=en) |
| `arabybot-python` | Python client of the [ArabyBot API](https://arabybot.com/developers?lang=en) |
| `django-arabic-search` | [Arabic search for Django](https://arabybot.com/guides/arabic-search-django) |

```console
$ nix run github:arabybot/nur-packages#franco-arabic -- "sabah el kheir"
$ nix build github:arabybot/nur-packages#araby-pixel
```

On NixOS:

```nix
fonts.packages = [ pkgs.nur.repos.arabybot.araby-pixel ];
```

Every package is built on the unstable and the stable channel once a week and after every change. The packaging is under the MIT licence; each program has its own, named in its `meta.license`. Written with an AI assistant. Problems: [issues](https://github.com/arabybot/nur-packages/issues) or support@arabybot.com.
