import sys
t=open(sys.argv[1]).read()
head=t[:t.index("\nanswer :")]
import re
head=re.sub(r'import (ArabicText|DomainName)\n','',head)
if 'names' in head: head+='\nanswer : String -> ( String, String )\nanswer typed =\n    ( typed, typed )\n'
else: head+='\nanswer : ( String, String ) -> String\nanswer ( kind, text ) =\n    kind ++ text\n'
print(head)
