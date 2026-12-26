# Copyright (c) 2026, ArabyHost <support@arabyhost.com>
# GNU General Public License v3.0+ (see LICENSE or https://www.gnu.org/licenses/gpl-3.0.txt)
# SPDX-License-Identifier: GPL-3.0-or-later

from __future__ import annotations

import tarfile
import zipfile

import pytest

from ansible_collections.arabyhost.cpanel.plugins.modules import deploy_files


@pytest.fixture
def site(tmp_path):
    (tmp_path / "css").mkdir()
    (tmp_path / "index.html").write_text("hello")
    (tmp_path / "css" / "site.css").write_text("a {}")
    return tmp_path


def tar(site, name, names, prefix=""):
    with tarfile.open(site / name, "w:gz") as archive:
        for entry in names:
            archive.add(site / entry, prefix + entry)
    return str(site / name)


def test_checksum_is_about_the_files(site):
    first = deploy_files.inspect(tar(site, "a.tar.gz", ["index.html", "css"]))
    (site / "index.html").touch()
    second = deploy_files.inspect(tar(site, "b.tgz", ["css", "index.html"], prefix="./"))
    assert first == second
    assert first[0] == 2
    (site / "index.html").write_text("changed")
    assert deploy_files.inspect(tar(site, "c.tar.gz", ["index.html", "css"]))[1] != first[1]


def test_zip(site):
    with zipfile.ZipFile(site / "a.zip", "w") as archive:
        archive.write(site / "css", "css")
        archive.write(site / "index.html", "index.html")
    assert deploy_files.inspect(str(site / "a.zip"))[0] == 1


@pytest.mark.parametrize("prefix", ["/", "../", "a/../../"])
def test_paths_that_lead_out(site, prefix):
    with zipfile.ZipFile(site / "a.zip", "w") as archive:
        archive.writestr(prefix + "x", "x")
    with pytest.raises(ValueError, match="leads out of the folder"):
        deploy_files.inspect(str(site / "a.zip"))


def test_archives_that_are_none(site):
    with pytest.raises(ValueError, match="no files"):
        deploy_files.inspect(tar(site, "empty.tar.gz", []))
    with pytest.raises(ValueError, match="must end in"):
        deploy_files.inspect(str(site / "index.html"))
    (site / "text.tar.gz").write_text("hello")
    with pytest.raises(tarfile.TarError):
        deploy_files.inspect(str(site / "text.tar.gz"))


@pytest.mark.parametrize("path, clean", [("public_html", "public_html"), ("/public_html/", "public_html"), ("sites//shop/.", "sites/shop")])
def test_folder(path, clean):
    assert deploy_files.folder(path) == clean


@pytest.mark.parametrize("path", ["", "/", ".", "..", "public_html/../..", "a,b", ".ansible-cpanel", ".ansible-cpanel/x"])
def test_folder_refuses(path):
    with pytest.raises(ValueError):
        deploy_files.folder(path)


@pytest.mark.parametrize(
    "output, broken",
    [
        ("./index.html\n./css/site.css\n", False),
        ("./cannot.html\n", False),
        ("./index.html\ntar: ./index.html: Cannot open: Is a directory\n", True),
        ("gzip: stdin: not in gzip format\n", True),
        ("tar: ./a: Wrote only 512 of 10240 bytes: Disk quota exceeded", True),
        ("The File Manager does not support extracting this type of archive.", True),
    ],
)
def test_what_tar_prints(output, broken):
    assert bool(deploy_files.BROKEN.search(output)) is broken


def test_two_folders_never_share_their_notes():
    names = {deploy_files.Deployment(None, dest).name for dest in ("a/b", "a_b", "a b")}
    assert len(names) == 3


def test_a_copy_never_overwrites_another(monkeypatch):
    class Account:
        copies = []

        def uapi(self, _module, _function, **options):
            return [{"file": name} for name in (self.copies if options["dir"] == deploy_files.PARKING else ["index.html"])]

        def fileman(self, _function, **options):
            assert options["destfiles"].split("/")[-1] not in self.copies
            self.copies.append(options["destfiles"].split("/")[-1])
            return ""

    now = [0]
    monkeypatch.setattr(deploy_files.time, "gmtime", lambda: deploy_files.time.struct_time((2026, 12, 26, 14, 3, now[0], 5, 360, 0)))
    monkeypatch.setattr(deploy_files.time, "sleep", lambda seconds: now.__setitem__(0, now[0] + seconds))
    deployment = deploy_files.Deployment(Account(), "public_html")
    assert deployment.copy().endswith("-20261226-140300.tar.gz")
    assert deployment.copy().endswith("-20261226-140301.tar.gz")
