/home/runner/work/arabybot-python/arabybot-python/check.v:44:26: error: cannot use `string` as `&string` in argument 1 to `compare_strings`
   42 |             return a.line - b.line
   43 |         }
   44 |         return compare_strings(a.code + a.message, b.code + b.message)
      |                                ~~~~~~~~~~~~~~~~~~
   45 |     })
   46 |     return c.found
/home/runner/work/arabybot-python/arabybot-python/check.v:44:46: error: cannot use `string` as `&string` in argument 2 to `compare_strings`
   42 |             return a.line - b.line
   43 |         }
   44 |         return compare_strings(a.code + a.message, b.code + b.message)
      |                                                    ~~~~~~~~~~~~~~~~~~
   45 |     })
   46 |     return c.found
