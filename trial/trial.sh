#!/bin/bash
# each line of snippets.txt in its own Scilab
export LC_ALL=C.UTF-8; $SCILAB/scilab-cli -nb -quit -f builder.sce > $O/build.txt 2>&1 < /dev/null
i=0; while IFS= read -r c; do i=$((i+1)); printf 'exec("loader.sce",-1);\n%s\nmprintf("fine\\n");exit(0)\n' "$c" > /tmp/s.sce
timeout 60 $SCILAB/scilab-cli -nb -quit -f /tmp/s.sce > $O/s$i.txt 2>&1 < /dev/null; echo "$VERSION $i exit $? $(tail -1 $O/s$i.txt | cut -c1-60) :: $c" >> $O/sum.txt; done < trial/snippets.txt
