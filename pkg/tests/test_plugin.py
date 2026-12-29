import os
import re
import stat
import subprocess
import sys
from pathlib import Path

import bcrypt
import pytest
from snakemake_interface_common.exceptions import WorkflowError
from snakemake_interface_report_plugins.registry import ReportPluginRegistry

from snakemake_report_plugin_website import NO_ROBOTS, Reporter, ReportSettings, check_folder, check_login

SNAKEFILE = """
report: "about.rst"

rule all:
    input: "counts.tsv", "نتائج.txt", "pages"

rule count:
    output: report("counts.tsv", caption="counts.rst", category="Counts", labels={"sample": "A & B"})
    shell: "printf 'gene\\\\tcount\\\\nTP53\\\\t12\\\\n' > {output}"

rule arabic:
    output: report("نتائج.txt", category="Text")
    shell: "echo 'مرحبا' > {output}"

rule pages:
    output: report(directory("pages"), htmlindex="index.html", category="Pages")
    shell:
        "mkdir -p {output}/sub; echo '<svg/>' > {output}/sub/dot.svg; "
        "echo '<img src=\\"sub/dot.svg\\">' > {output}/index.html"
"""


def snakemake(folder, *args, **env):
    done = subprocess.run(
        [sys.executable, "-m", "snakemake", "--cores", "1", *args],
        cwd=folder,
        env={**os.environ, **env},
        capture_output=True,
        text=True,
        check=False,
    )
    return done.returncode, done.stdout + done.stderr


@pytest.fixture(scope="module")
def workflow(tmp_path_factory):
    folder = tmp_path_factory.mktemp("workflow")
    (folder / "Snakefile").write_text(SNAKEFILE, encoding="utf-8")
    (folder / "about.rst").write_text("What this workflow does.\n")
    (folder / "counts.rst").write_text("Reads per gene.\n")
    code, out = snakemake(folder)
    assert code == 0, out
    return folder


def website(folder, *args, **env):
    return snakemake(folder, "--reporter", "website", *args, **env)


def test_registry():
    registry = ReportPluginRegistry()
    registry.collect_plugins()
    plugin = registry.get_plugin("website")
    assert plugin.reporter is Reporter
    assert plugin.settings_cls is ReportSettings


def test_open_report(workflow):
    code, out = website(workflow, "--report-website-path", "out/site", "--report-website-title", "A <b> & B")
    assert code == 0, out
    site = workflow / "out/site"
    assert "Website written to out/site" in out
    page = (site / "index.html").read_text(encoding="utf-8")
    assert "<title>A &lt;b&gt; &amp; B</title>" in page and "Snakemake Report</title>" not in page
    assert NO_ROBOTS in page.partition("</head>")[0]
    assert "What this workflow does." in page and "Reads per gene." in page

    raw = {str(f.relative_to(site)) for f in (site / "data/raw").rglob("*") if f.is_file()}
    assert {Path(f).name for f in raw} == {"counts.tsv", "نتائج.txt", "index.html", "dot.svg"}
    for name in ("counts.tsv", "index.html"):
        (path,) = [f for f in raw if f.endswith("/" + name)]
        assert path in page, "the page points to the file"
    assert any(f.endswith("/sub/dot.svg") for f in raw)

    assert not (site / "report.html").exists()
    rules = (site / ".htaccess").read_text()
    assert "X-Robots-Tag" in rules and "Auth" not in rules
    assert sorted(p.name for p in (workflow / "out").iterdir()) == ["site"], "nothing else is left behind"


def test_new_report_replaces_the_old_one(workflow):
    site = workflow / "again"
    assert website(workflow, "--report-website-path", "again")[0] == 0
    (site / "data/raw/left-over.txt").write_text("old")
    code, out = website(workflow, "--report-website-path", str(site), "--report-website-search-engines")
    assert code == 0, out
    assert not (site / "data/raw/left-over.txt").exists()
    assert NO_ROBOTS not in (site / "index.html").read_text(encoding="utf-8")
    assert "X-Robots-Tag" not in (site / ".htaccess").read_text()


def test_foreign_folder_is_left_alone(workflow):
    mine = workflow / "mine"
    mine.mkdir()
    (mine / "thesis.txt").write_text("years of work")
    code, out = website(workflow, "--report-website-path", "mine")
    assert code != 0
    assert "has files that this plugin did not write" in out
    assert [f.name for f in mine.iterdir()] == ["thesis.txt"]


def test_empty_folder_is_fine_and_a_file_is_not(tmp_path):
    check_folder(tmp_path)
    check_folder(tmp_path / "new")
    (tmp_path / "file").write_text("")
    with pytest.raises(WorkflowError, match="is not a folder"):
        check_folder(tmp_path / "file")
    (tmp_path / "link").symlink_to(tmp_path)
    with pytest.raises(WorkflowError, match="is not a folder"):
        check_folder(tmp_path / "link")


def test_password_and_strict_umask(workflow):
    before = os.umask(0o077)
    try:
        code, out = website(
            workflow,
            "--report-website-path",
            "locked",
            "--report-website-user",
            "lab",
            "--report-website-htpasswd-path",
            "/home/lab/my reports/locked.htpasswd",
            SNAKEMAKE_REPORT_WEBSITE_PASSWORD="correct horse",
        )
    finally:
        os.umask(before)
    assert code == 0, out
    assert "correct horse" not in out
    rules = (workflow / "locked/.htaccess").read_text()
    assert 'AuthUserFile "/home/lab/my reports/locked.htpasswd"' in rules and "Require valid-user" in rules
    user, _, hashed = (workflow / "locked.htpasswd").read_text().strip().partition(":")
    assert user == "lab" and re.match(r"\$2y\$10\$", hashed)
    assert bcrypt.checkpw(b"correct horse", hashed.replace("$2y$", "$2b$").encode())
    assert stat.S_IMODE((workflow / "locked.htpasswd").stat().st_mode) == 0o600
    for item in (workflow / "locked").rglob("*"):
        assert stat.S_IMODE(item.stat().st_mode) == (0o755 if item.is_dir() else 0o644), item
    assert "correct horse" not in (workflow / "locked/index.html").read_text(encoding="utf-8")


@pytest.mark.parametrize(
    "given,message",
    [
        ({"user": "lab"}, "--report-website-password and --report-website-htpasswd-path"),
        ({"password": "x"}, "--report-website-user and --report-website-htpasswd-path"),
        ({"user": "lab", "password": "x"}, "--report-website-htpasswd-path must be given"),
        ({"user": "a:b", "password": "x", "htpasswd_path": "/h/p"}, "colon"),
        ({"user": "lab", "password": "x", "htpasswd_path": "h/p"}, "full path"),
        ({"user": "lab", "password": "x", "htpasswd_path": '/h/p"\nRequire all granted'}, "full path"),
        ({"user": "lab", "password": "x", "htpasswd_path": "/h/"}, "full path"),
        ({"user": "lab", "password": "س" * 37, "htpasswd_path": "/h/p"}, "too long"),
    ],
)
def test_login_mistakes(given, message):
    with pytest.raises(WorkflowError, match=message):
        check_login(ReportSettings(path=Path("x"), **given))


def test_no_login():
    assert check_login(ReportSettings(path=Path("x"))) is None
