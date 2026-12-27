# Hijri Calendar

A panel for the Hijri date. It shows today with the moon of tonight, the whole month in both calendars, or the number of days that are left until Ramadan, Eid and other occasions.

![Three panels: the date of today with the moon, the days until Ramadan, and the month](https://raw.githubusercontent.com/arabybot/grafana-hijri-calendar/main/src/img/dashboard.png)

- **Six languages**: Arabic, English, French, Indonesian, Turkish and Urdu. Arabic and Urdu run from right to left.
- **Digits as you read them**: 0123 or ٠١٢٣, whatever the language.
- **Two calendars**: Umm al-Qura, the official one of Saudi Arabia, and the tabular one.
- **A correction of up to two days** for countries where the sighting of the moon began the month on another day.
- **Fits every size**, from a small tile to a screen on the wall, in the dark and in the light theme.
- **Needs no data source** and sends nothing anywhere. The dates come from the calendar tables that every browser carries.

![The same dashboard in Arabic, running from right to left](https://raw.githubusercontent.com/arabybot/grafana-hijri-calendar/main/src/img/arabic.png)

## Requirements

Grafana 12.3 or later.

## Getting started

Add a panel to a dashboard and choose **Hijri Calendar** as its visualization. It draws itself at once, without a query. The day changes at midnight in the time zone of the dashboard.

## Options

![The options of the panel](https://raw.githubusercontent.com/arabybot/grafana-hijri-calendar/main/src/img/options.png)

| Option                      | What it does                                                                                                     |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| **Show**                    | **Today**, **Month** or **Countdown**                                                                            |
| **Count down to**           | Ramadan, Eid al-Fitr, the Day of Arafah, Eid al-Adha, the Hijri New Year, Ashura, Mawlid, or whatever comes next |
| **Language** and **Digits** | Names and direction follow the language. The digits can be chosen apart from it                                  |
| **Calendar**                | Umm al-Qura or tabular                                                                                           |
| **Correction**              | Moves the Hijri date by one or two days, in both directions                                                      |
| **Gregorian date**          | Shows or hides the other calendar                                                                                |
| **Moon**                    | The shape of the moon in that night, seen from the northern half of the earth                                    |
| **Time**                    | A clock under the date of today, in the time zone of the dashboard                                               |
| **The week begins on**      | Saturday, Sunday or Monday, for the view of the month                                                            |
| **Color**                   | The color of today and of the large numbers                                                                      |

## Good to know

- Religious authorities announce Ramadan and the feasts after the sighting of the moon. The panel shows the calculated calendar, which can differ from the announcement by a day. Set **Correction** when that happens.
- A Hijri day begins at sunset. Like most calendars and phones, the panel changes the date at midnight.

## Help

Questions, corrections of a translation and wishes for another language are welcome in the [issues](https://github.com/arabybot/grafana-hijri-calendar/issues). The [documentation](https://arabybot.com/grafana/) shows more examples. Written by [ArabyBot](https://arabybot.com/?lang=en) and published under the Apache License 2.0.
