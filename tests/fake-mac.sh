#!/bin/bash
# pbpaste, pbcopy, osascript in one, chosen by the first word
case "$1" in
  pbpaste) cat "$BOARD/board";;
  pbcopy) cat > "$BOARD/board";;
  osascript) [ -f "$BOARD/refuse" ] && { echo 'execution error: osascript is not allowed to send keystrokes. (1002)' >&2; exit 1; }
    if [ "${@: -1}" = 8 ]; then [ -s "$BOARD/selected" ] || { echo none; exit; }; cat "$BOARD/selected" > "$BOARD/board"; fi; echo ok;;
esac
