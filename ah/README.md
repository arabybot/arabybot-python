# weblog for GNU Octave

Reads the access log of Apache, Nginx or LiteSpeed into columns and answers the usual questions: which pages, how many errors, when is the rush, and how many PHP workers does it need. Eight functions in m-files, nothing to compile.

![Requests of one day in steps of 30 minutes, one line for each kind of answer](doc/weblog-plot.png)

```octave
pkg install "https://github.com/arabyhost/octave-weblog/archive/refs/tags/v1.0.0.tar.gz"
pkg load weblog

visits = weblog_read ("access.log");
[pages, hits] = weblog_top (visits.path, 10)

people = ! weblog_is_bot (visits.agent);
mean (visits.status(people) >= 500)            # share of visits that met an error

[most, start] = weblog_peak (visits.time, 60)  # busiest 60 seconds
weblog_workers (most / 60, 0.8)                # workers it needs at 0.8 s a page

weblog_plot (visits)
```

| Function | What it does |
| --- | --- |
| `weblog_read` | Reads the Common and the Combined Log Format into a struct of columns, times in UTC seconds |
| `weblog_top` | Counts the values of a column, or adds up another one for them, such as bytes for each page |
| `weblog_rate` | Requests in every interval, empty ones included |
| `weblog_peak` | The busiest seconds, with a sliding window |
| `weblog_plot` | Draws 2xx, 3xx, 4xx and 5xx over time |
| `weblog_is_bot` | Tells robots, monitors and scripts that give their name |
| `weblog_mask` | Hides the end of IPv4 and IPv6 addresses before you share a log |
| `weblog_workers` | Number of workers for a load, with the Erlang C formula |

`help weblog_read` shows the details of each one, `pkg test weblog` runs the tests.

## Good to know

- The whole file is read into memory. Cut a very large log into days first.
- Lines in another format are left out and counted in `visits.skipped`.
- `weblog_is_bot` believes what the program says about itself. A robot that calls itself Chrome passes as a person.
- `weblog_workers` assumes that visitors come independently of each other. After a newsletter or a post that spreads they do not, so leave room above its answer.

MIT licence. Made by [ArabyHost](https://arabyhost.com/en/), a web host in Cairo. Mistakes and wishes: [issues](https://github.com/arabyhost/octave-weblog/issues) or support@arabyhost.com. The code was written with an AI assistant and is tested on several Octave versions by the workflow in this repository.
