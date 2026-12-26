"""Tries every example of the README with the Caddy that was just built."""
import json, os, re, subprocess, sys
module, caddy = sys.argv[1:]
text = open("README.md", encoding="utf-8").read()
failed = 0
def run(name, *command, **options):
    global failed
    done = subprocess.run(command, capture_output=True, text=True, **options)
    failed += done.returncode != 0
    print("ok  " if done.returncode == 0 else "FAIL", name, "" if done.returncode == 0 else (done.stdout + done.stderr)[-900:])
for i, (language, code) in enumerate(re.findall(r"```(\w+)\n(.*?)```", text, re.S)):
    if language == "caddyfile":
        # fmt keeps the columns apart with single spaces, which is why only validate is asked
        os.makedirs(f"/tmp/r{i}", exist_ok=True)
        open(f"/tmp/r{i}/Caddyfile", "w").write(code)
        run(f"caddyfile {i}", caddy, "validate", "--config", f"/tmp/r{i}/Caddyfile")
    elif language == "json" and '"handler"' in code:
        config = {"apps": {"http": {"servers": {"s": {"listen": [":9999"], "routes": [{"handle": [json.loads(code)]}]}}}}}
        open(f"/tmp/r{i}.json", "w").write(json.dumps(config))
        run(f"json {i}", caddy, "validate", "--config", f"/tmp/r{i}.json")
    elif language == "dockerfile":
        code = code.replace(f"--with {module}", f"--with {module}=/src").replace("AS builder\n", "AS builder\nCOPY . /src\n")
        run(f"dockerfile {i}", "docker", "build", "-q", "-t", "tried", "-f", "-", ".", input=code)
        run("  it has the module", "sh", "-c", "docker run --rm tried caddy list-modules --packages | grep " + module)
sys.exit(failed)
