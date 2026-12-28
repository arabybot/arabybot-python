import subprocess
PAIRS = [l.split('|') for l in """أحمد|احمد|hamza above
إيمان|ايمان|hamza below
آمال|امال|madda
فاطمة|فاطمه|teh marbuta
مصطفى|مصطفي|alef maksura
مؤمن|مومن|hamza on waw
رائد|رايد|hamza on yeh
مُحَمَّد|محمد|vowel marks
محـــمد|محمد|tatweel
٢٠٢٦|2026|digits
سامي|سامى|yeh at the end
یاسر|ياسر|Persian yeh""".split('\n')]
vals = ','.join(f"('{a}','{b}','{c}')" for a, b, c in PAIRS)
def run(name, cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    print('##', name); print(r.stdout.strip()); print(r.stderr.strip()[-300:])
for n, c, cl in (('mysql 8.4', 'my', 'mysql'), ('mariadb 11.8', 'ma', 'mariadb')):
    run(n, ['docker', 'exec', '-i', c, cl, '-uroot', '-px', '--default-character-set=utf8mb4', 't', '-N', '-e',
        "select version(); create table p(id int auto_increment primary key,a varchar(40),b varchar(40),c varchar(40)); insert into p(a,b,c) values " + vals +
        "; select collation_name from information_schema.columns where table_name='p' and column_name='a'; select c,a=b,a like b from p order by id; "
        "create table u(a varchar(40) unique); insert into u values('أحمد'); insert into u values('احمد');"])
run('postgres 18', ['docker', 'exec', '-i', 'pg', 'psql', '-U', 'postgres', '-At', '-c', 'select version()', '-c',
    "create table p(id serial, a varchar(40), b varchar(40), c varchar(40))", '-c', "insert into p(a,b,c) values " + vals, '-c', "select c,a=b,a like b from p order by id"])
