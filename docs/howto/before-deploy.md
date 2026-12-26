# Check every change before it goes live

The command ends with 1 when a file has an error, and with 0 when there are only warnings or nothing. So it can stand in front of anything that publishes a
zone.

## In a script

% fresh
% run: mkdir -p zones && cp $TRY/../docs/example.zone zones/example.com.zone
```{code-block} shell
:caption: publish.sh

#!/bin/sh
set -e                          # stop at the first command that fails
dns-zone-check zones/*.zone
echo "Here you copy the zones and reload the name server."
```

```console
$ sh publish.sh > /dev/null; echo "ended with $?"
ended with 1
```

With `set -e` nothing after the check runs.

## In GitHub Actions

% skip: runs only on GitHub
```yaml
name: Zones
on: [push, pull_request]
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - run: pipx run dns-zone-check zones/*.zone
```

`pipx` is installed on GitHub's machines, so there is nothing to set up. To see the mistakes beside the lines of a pull request, let sed write them the way
GitHub reads them:

% skip: the same command is tried below
```yaml
      - run: |
          pipx run dns-zone-check zones/*.zone > found.txt || code=$?
          sed -E 's/^([^:]+):([0-9]+):([0-9]+): (error|warning): /::\4 file=\1,line=\2,col=\3::/' found.txt
          exit ${code:-0}
```

This turns a line into:

```console
$ dns-zone-check zones/*.zone | sed -E 's/^([^:]+):([0-9]+):([0-9]+): (error|warning): /::\4 file=\1,line=\2,col=\3::/' | head -1
::error file=zones/example.com.zone,line=9,col=22::The dot at the end is missing, so DNS reads mail.example.com.example.com.
```

## Before each commit

With Git alone, put this into `.git/hooks/pre-commit` and make the file executable:

```{code-block} shell
:caption: hooks/pre-commit.sh

#!/bin/sh
git diff --cached --name-only --diff-filter=ACM -- '*.zone' | while read -r file; do
    git show ":$file" | dns-zone-check - || { echo "in $file"; exit 1; }
done
```

It checks what you are about to commit, which can differ from the file on your disk.

% run: git init -q . && git add zones && ! sh hooks/pre-commit.sh > /dev/null
## With warnings as errors

A warning does not change how the command ends. To stop on warnings as well, ask whether it said anything:

```console
$ test -z "$(dns-zone-check zones/*.zone)" || echo "not clean"
not clean
```

## Then ask your name server

This check looks for things that are wrong in meaning. A name server has its own check of the form, such as `named-checkzone` of BIND. Use both: BIND does
not mind a forgotten dot, because the name is correct, only not the one you meant.
