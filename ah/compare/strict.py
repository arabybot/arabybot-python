"""The answers of the idna library (pip install idna) for the names in names.json."""
import json

import idna

answers = []
for name in json.load(open("names.json", encoding="utf-8")):
    try:
        answers.append(idna.encode(name, uts46=True, std3_rules=True).decode())
    except idna.IDNAError as error:
        answers.append("no: %s" % error)
print(json.dumps(answers))
