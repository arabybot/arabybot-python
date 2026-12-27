import os, subprocess, sys, yaml
flow = yaml.safe_load(open(sys.argv[1])); log = open(sys.argv[2], 'w')
for job in flow['jobs'].values():
    env = {**os.environ, **{k: str(v) for k, v in job.get('env', {}).items()}}
    for step in job['steps']:
        if 'run' not in step: continue
        name = step.get('name') or step['run'].split('\n')[0]
        done = subprocess.run(['bash', '-e', '-o', 'pipefail', '-c', step['run']], env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        log.write(f'=== {name}\n{done.stdout}\n')
        print('ok  ' if done.returncode == 0 else 'FAIL', name, flush=True)
        if done.returncode: print(done.stdout[-3000:], flush=True); sys.exit(1)
