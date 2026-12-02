"""Run against the private PostgreSQL instance started by run-database-tests.sh."""
from concurrent.futures import ThreadPoolExecutor
import subprocess
import json

ORG = '10000000-0000-4000-8000-000000000001'
OWNER = '20000000-0000-4000-8000-000000000001'

def query(sql):
    return subprocess.run(['psql', '-X', '-At', '-v', 'ON_ERROR_STOP=1', '-c', sql], text=True, capture_output=True)

def create(name, members=None):
    payload = json.dumps({'name': name, 'memberIds': members or []})
    return query(f"SELECT set_config('request.jwt.claim.sub','{OWNER}',false); SELECT public.department_command('{ORG}','create',NULL,'{payload}');")

assert query("SELECT count(*) FROM departments WHERE name='Design'").stdout.strip() == '1'
print('PASS: saved departments persist across database connections')

with ThreadPoolExecutor(max_workers=6) as pool:
    results = list(pool.map(lambda _: create('Concurrent department'), range(6)))
assert sum(r.returncode == 0 for r in results) == 1, [(r.returncode, r.stderr) for r in results]
assert all(r.returncode == 0 or 'duplicate key' in r.stderr for r in results)
assert query("SELECT count(*) FROM departments WHERE name='Concurrent department'").stdout.strip() == '1'
print('PASS: six concurrent creates produce one department and five duplicate conflicts')

with ThreadPoolExecutor(max_workers=2) as pool:
    results = list(pool.map(lambda name: create(name, ['20000000-0000-4000-8000-000000000003']), ['Concurrent A','Concurrent B']))
assert sum(r.returncode == 0 for r in results) == 1, [(r.returncode, r.stderr) for r in results]
assert any('already belongs' in r.stderr for r in results)
assert query("SELECT count(*) FROM departments WHERE name IN ('Concurrent A','Concurrent B')").stdout.strip() == '1'
print('PASS: competing assignments serialize; losing transaction leaves no incomplete department')
