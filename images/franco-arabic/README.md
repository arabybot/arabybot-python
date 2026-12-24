# franco-arabic

Turns Franco Arabic (Arabizi, Arabish, the Arabic chat alphabet) into Arabic script, without the internet.

```
docker run --rm arabybot/franco-arabic ezayak 3amel eh
docker run -i --rm arabybot/franco-arabic < chat.txt
docker run --rm arabybot/franco-arabic --options 7abibi
```

| Written | Comes out |
| --- | --- |
| ana 3ayez a3raf el se3r | أنا عايز أعرف السعر |
| momken 2a3raf el order hayewsal emta? | ممكن أعرف الأوردر هيوصل امتى؟ |
| shlonak shu a5barak | شلونك شو أخبارك |

Egyptian Arabic first, with Gulf, Levantine and formal words. `--options` shows every word's other possible spellings and says which are guesses. Links, e-mail addresses and prices stay as they are.

- [The same converter in the browser, and how accurate it is](https://arabybot.com/tools/franco-to-arabic?lang=en) ([بالعربية](https://arabybot.com/tools/franco-to-arabic))
- [Source, for JavaScript and Swift](https://github.com/arabybot/franco-arabic)
- [How Arabic customers really write: dialect, Franco and voice notes](https://arabybot.com/reports/arabic-customer-language?lang=en)

The code is MIT. The dictionary holds a word list by Hermit Dave under CC BY-SA 4.0.

Made by [ArabyBot](https://arabybot.com/?lang=en), a platform for customer messages in Arabic on WhatsApp, Instagram, Messenger and TikTok. Built every week from [arabybot/containers](https://github.com/arabybot/containers), so the base image keeps its security fixes. Also at `ghcr.io/arabybot/franco-arabic`.
