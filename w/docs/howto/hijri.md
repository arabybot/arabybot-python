---
myst:
  html_meta:
    description: Hijri dates on a Matplotlib axis. Ticks on the first day of each Hijri month, Ramadan marked, by the Umm al-Qura calendar.
---

# Hijri dates

The data keeps its ordinary dates. Only the ticks and their labels follow the Hijri calendar:

```{literalinclude} ../../examples/ramadan.py
:language: python
:start-at: import
```

![Orders per day on an axis of Hijri months, with Ramadan marked](../images/ramadan.png)

`HijriLocator()` puts ticks on the first day of the months, and only as many as fit. `HijriLocator(bymonth=9)` marks the first day of each
Ramadan, `HijriLocator(bymonth=[9, 12])` that of Ramadan and ذو الحجة.

`HijriDateFormatter` knows `%d` and `%-d` for the day, `%m` and `%-m` for the number of the month, `%B` for its name and `%Y` for the year.

## Which calendar

The dates are those of the Umm al-Qura calendar, which Saudi Arabia publishes in advance. A country that waits for the sighting of the moon can
be a day off. The calendar covers 1343 to 1500 AH, which is August 1924 to November 2077. Outside of these years there are no ticks.
