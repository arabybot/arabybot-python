import sys, yaml, json
sys.path.insert(0, sys.argv[1])
from megalinter import plugin_audit as a, plugin_trust as t
import inspect
for f in sys.argv[2:]:
    d = yaml.load(open(f, encoding='utf-8'), Loader=a.DESCRIPTOR_YAML_LOADER)
    r = a.audit_descriptor(d, f.rsplit('/', 1)[-1], a.core_inventory())
    print(f); print(json.dumps(r, indent=1, default=str)[:3500]); print('install findings:', t.install_findings(d))
