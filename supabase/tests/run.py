#!/usr/bin/env python3
"""Pelari tes database lokal: Postgres tertanam + stub auth + semua migrasi + tes *.test.sql.

Pemakaian:
  python3 supabase/tests/run.py              # jalankan semua tes
  python3 supabase/tests/run.py schema       # hanya tes yang namanya memuat 'schema'
  python3 supabase/tests/run.py --serve      # siapkan DB lalu tetap hidup (untuk tes @integration)
"""
import glob, os, re, subprocess, sys, time, warnings
warnings.filterwarnings("ignore")
import pgserver

HERE = os.path.dirname(os.path.abspath(__file__))
MIGRATIONS = sorted(glob.glob(os.path.join(HERE, "..", "migrations", "*.sql")))
PSQL = os.path.join(os.path.dirname(pgserver.__file__), "pginstall", "bin", "psql")
DBNAME = "apotek_test"

def psql(uri, *args):
    return subprocess.run([PSQL, "-X", "-q", "-v", "ON_ERROR_STOP=1", uri, *args],
                          capture_output=True, text=True)

def must(res, what):
    if res.returncode != 0:
        print(f"GAGAL menyiapkan {what}:\n{res.stderr}")
        sys.exit(2)

def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    serve = "--serve" in sys.argv
    server = pgserver.get_server("/tmp/apotek_pg", cleanup_mode="stop")
    admin_uri = server.get_uri()
    uri = admin_uri.replace("/postgres?", f"/{DBNAME}?")
    must(psql(admin_uri, "-c", f"drop database if exists {DBNAME} with (force)"), "drop db")
    must(psql(admin_uri, "-c", f"create database {DBNAME}"), "create db")
    for f in [os.path.join(HERE, "_local_stub.sql"), os.path.join(HERE, "_helpers.sql"), *MIGRATIONS]:
        must(psql(uri, "-f", f), os.path.basename(f))

    if serve:
        print(f"DATABASE_URL={uri}", flush=True)
        while True: time.sleep(3600)

    tests = sorted(p for p in glob.glob(os.path.join(HERE, "*.test.sql"))
                   if not args or any(a in os.path.basename(p) for a in args))
    failed = 0
    for path in tests:
        res = psql(uri, "-f", path)
        oks = len(re.findall(r"NOTICE:\s+ok - ", res.stderr))
        name = os.path.basename(path)
        if res.returncode == 0:
            print(f"PASS {name} ({oks} pemeriksaan)")
        else:
            failed += 1
            msg = next((l for l in res.stderr.splitlines() if "FAIL" in l or "ERROR" in l), res.stderr.strip()[:300])
            print(f"FAIL {name} (setelah {oks} pemeriksaan lolos)\n     {msg.strip()}")
    print(f"\n{len(tests) - failed}/{len(tests)} berkas tes lulus")
    sys.exit(1 if failed else 0)

main()
