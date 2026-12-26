#!/usr/bin/python

# Copyright (c) 2026, ArabyHost <support@arabyhost.com>
# GNU General Public License v3.0+ (see LICENSE or https://www.gnu.org/licenses/gpl-3.0.txt)
# SPDX-License-Identifier: GPL-3.0-or-later

from __future__ import annotations

DOCUMENTATION = r"""
module: deploy_files
short_description: Upload an archive to a cPanel account and unpack it there
version_added: 1.0.0
description:
  - Uploads a C(tar.gz) or C(zip) archive in one request, unpacks it over a folder of the account, such as
    C(public_html), and removes the archive again. It needs neither SSH nor FTP.
  - Before that it packs what the folder holds into an archive in C(.ansible-cpanel) in the home of the account, outside
    the website, so that you can go back.
  - Files that the folder has and the archive lacks stay where they are.
author: "ArabyHost (@arabyhost)"
extends_documentation_fragment:
  - arabyhost.cpanel.account
attributes:
  check_mode:
    description: Can run in C(check_mode) and return changed status prediction without modifying the target.
    support: full
  diff_mode:
    description: Will return details on what has changed when in diff mode.
    support: none
options:
  src:
    description:
      - The archive, on the host that runs the module. Its name ends in C(.tar.gz), C(.tgz) or C(.zip).
      - Its paths count from O(dest). An archive with C(index.html) at its top puts that file directly in O(dest).
    type: path
    required: true
  dest:
    description:
      - The folder that receives the files, inside the home of the account. It is created when it is missing.
    type: str
    default: public_html
  backup:
    description:
      - Whether to keep a copy of the folder as it was. The copy counts in the disk space of the account.
    type: bool
    default: true
  keep_backups:
    description:
      - How many of these copies to keep for each folder. Older ones are deleted. Files that this module did not make are
        never touched.
    type: int
    default: 3
  force:
    description:
      - Whether to deploy although the same files were deployed last time.
      - Use it when somebody has changed the files on the server in the meantime, because the module does not look at them.
    type: bool
    default: false
  timeout:
    description:
      - Time to wait for each answer, in seconds. Packing and unpacking a large site takes a while.
    type: int
    default: 300
notes:
  - The files are replaced one after the other, so a visitor can meet old and new files for a moment.
  - To go back, unpack the copy with the File Manager of cPanel in the folder above O(dest).
"""

EXAMPLES = r"""
- name: Pack the site that was built here
  ansible.builtin.command: tar -czf /tmp/site.tar.gz -C dist .
  changed_when: false
  check_mode: false
  delegate_to: localhost

- name: Put it online
  arabyhost.cpanel.deploy_files:
    host: server.example.net
    username: demo
    api_token: "{{ cpanel_token }}"
    src: /tmp/site.tar.gz
  delegate_to: localhost
  register: deploy

- name: Say where the old site is
  ansible.builtin.debug:
    msg: "The site as it was: {{ deploy.backup_file }}"
  when: deploy.backup_file | default(none)
"""

RETURN = r"""
files:
  description: How many files the archive holds.
  returned: success
  type: int
  sample: 128
checksum:
  description:
    - SHA-256 of the paths, the modes and the contents in the archive. It stays the same when the same files are packed
      again at another time.
  returned: success
  type: str
  sample: 9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08
backup_file:
  description: The copy of the folder as it was, counted from the home of the account.
  returned: when a copy was made
  type: str
  sample: .ansible-cpanel/public_html-20261226-140300.tar.gz
"""

import hashlib
import json
import os
import re
import secrets
import tarfile
import time
import zipfile

from ansible.module_utils.basic import AnsibleModule

from ansible_collections.arabyhost.cpanel.plugins.module_utils.cpanel import CPanel, CPanelError, Refusal, argument_spec

# A folder of ours in the account's home, outside the website.
PARKING = ".ansible-cpanel"

# What tar and unzip print when a file did not reach its place, although cPanel calls the job done.
BROKEN = re.compile(
    r"[^\n]*(?:cannot |not in gzip format|unexpected end|quota exceeded|no space left|permission denied|does not support extracting)[^\n]*", re.I
)


def extension(path):
    for ending in (".tar.gz", ".tgz", ".zip"):
        if path.lower().endswith(ending):
            return ending
    raise ValueError("its name must end in .tar.gz, .tgz or .zip")


def content(path):
    """Yield the name, the mode and the SHA-256 of every file in the archive."""

    def digest(handle):
        result = hashlib.sha256()
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            result.update(block)
        return result.hexdigest()

    if extension(path) == ".zip":
        with zipfile.ZipFile(path) as archive:
            for entry in archive.infolist():
                if not entry.is_dir():
                    with archive.open(entry) as handle:
                        yield entry.filename, (entry.external_attr >> 16) & 0o777, digest(handle)
        return
    with tarfile.open(path, "r:gz") as archive:
        for entry in archive:
            if entry.isfile():
                yield entry.name, entry.mode & 0o777, digest(archive.extractfile(entry))
            elif not entry.isdir():
                yield entry.name, 0, entry.linkname


def inspect(path):
    """Return how many files the archive holds and their checksum, or raise ValueError."""
    found = []
    for name, mode, digest in content(path):
        if name.startswith("/") or ".." in name.split("/"):
            raise ValueError(f"the path {name} leads out of the folder")
        found.append((re.sub(r"^(\./)+", "", name), mode, digest))
    if not found:
        raise ValueError("it holds no files")
    return len(found), hashlib.sha256(json.dumps(sorted(found)).encode()).hexdigest()


def folder(path):
    """Return a folder inside the account's home, or raise ValueError."""
    parts = [part for part in path.strip("/").split("/") if part not in ("", ".")]
    if not parts or ".." in parts or "," in path or parts[0] == PARKING:
        raise ValueError("it has to be a folder inside the home of the account, such as public_html")
    return "/".join(parts)


class Deployment:
    def __init__(self, cpanel, dest):
        self.cpanel = cpanel
        self.dest = dest
        # Two folders never share a name, even when both become "a_b".
        self.name = "{0}-{1}".format(re.sub(r"[^A-Za-z0-9.-]", "_", dest), hashlib.sha256(dest.encode()).hexdigest()[:6])

    def listing(self, path):
        """Return what a folder holds, hidden files included, or None when it does not exist."""
        try:
            rows = self.cpanel.uapi("Fileman", "list_files", dir=path, show_hidden=1, include_mime=0, include_hash=0, include_permissions=0)
        except Refusal:
            return None
        return [row.get("file") for row in rows or []]

    def last(self):
        """Return what the last run wrote down about this folder."""
        note = f"{self.name}.json"
        if note not in (self.listing(PARKING) or []):
            return {}
        text = self.cpanel.uapi("Fileman", "get_file_content", dir=PARKING, file=note, from_charset="UTF-8", to_charset="UTF-8").get("content")
        try:
            state = json.loads(text or "")
        except ValueError:
            return {}
        return state if isinstance(state, dict) else {}

    def write_down(self, state):
        note, text = f"{self.name}.json", json.dumps(state)
        self.cpanel.uapi("Fileman", "save_file_content", dir=PARKING, file=note, content=text, from_charset="UTF-8", to_charset="UTF-8", fallback=0)

    def make_folder(self, path, mode):
        parent = ""
        for name in path.split("/"):
            try:
                self.cpanel.fileman("mkdir", path=parent, name=name, permissions=mode)
            except Refusal as error:
                if "exist" not in str(error).lower():
                    raise
            parent = f"{parent}/{name}".lstrip("/")

    def copy(self):
        """Pack the folder as it is. Return the archive, or None when there was nothing to keep."""
        if not self.listing(self.dest):
            return None
        while True:
            name = "{0}-{1}.tar.gz".format(self.name, time.strftime("%Y%m%d-%H%M%S", time.gmtime()))
            if name not in (self.listing(PARKING) or []):
                break
            time.sleep(1)  # a run in the same second made this one, and it must not be overwritten
        output = self.cpanel.fileman("fileop", op="compress", sourcefiles=self.dest, destfiles=f"/{PARKING}/{name}", metadata="tar.gz", doubledecode=0)
        broken = BROKEN.search(output)
        if broken or name not in (self.listing(PARKING) or []):
            raise Refusal("the copy of the old files was not made: {0}".format(broken.group().strip() if broken else "cPanel gave no reason"))
        return f"{PARKING}/{name}"

    def unpack(self, path):
        with open(path, "rb") as handle:
            archive = handle.read()
        name = f"upload-{secrets.token_hex(12)}{extension(path)}"
        self.cpanel.upload(PARKING, name, archive)
        try:
            self.make_folder(self.dest, "0755")
            output = self.cpanel.fileman("fileop", op="extract", sourcefiles=f"{PARKING}/{name}", destfiles=f"/{self.dest}", doubledecode=0)
            broken = BROKEN.search(output)
            if broken:
                raise Refusal(broken.group().strip())
        finally:
            self.remove(f"{PARKING}/{name}")

    def remove(self, path):
        """Delete a file of ours. A file that stays behind is no reason to fail."""
        try:
            self.cpanel.fileman("fileop", op="unlink", sourcefiles=path, doubledecode=0)
            return True
        except CPanelError:
            return False


def main():
    module = AnsibleModule(
        argument_spec=dict(
            argument_spec(
                src=dict(type="path", required=True),
                dest=dict(type="str", default="public_html"),
                backup=dict(type="bool", default=True),
                keep_backups=dict(type="int", default=3),
                force=dict(type="bool", default=False),
            ),
            timeout=dict(type="int", default=300),
        ),
        supports_check_mode=True,
    )
    src, backup, keep = module.params["src"], module.params["backup"], module.params["keep_backups"]
    if keep < 1:
        module.fail_json(msg="Keep at least one copy, or set backup=false.")
    if not os.path.isfile(src):
        module.fail_json(msg=f"There is no archive {src}. Did the task that packs it run on this host?")
    try:
        files, checksum = inspect(src)
    except (ValueError, OSError, tarfile.TarError, zipfile.BadZipFile, EOFError) as error:
        module.fail_json(msg=f"The archive {src} cannot be used: {error}.")
    try:
        dest = folder(module.params["dest"])
    except ValueError as error:
        module.fail_json(msg=f"The option dest is not right: {error}.")

    result = {"files": files, "checksum": checksum}
    deployment = Deployment(CPanel(module.params), dest)
    try:
        last = deployment.last()
        if last.get("checksum") == checksum and not module.params["force"]:
            module.exit_json(changed=False, **result)
        if module.check_mode:
            module.exit_json(changed=True, **result)

        deployment.make_folder(PARKING, "0700")
        backups = [path for path in last.get("backups") or [] if path.startswith(f"{PARKING}/{deployment.name}-")]
        if backup:
            copied = deployment.copy()
            if copied:
                result["backup_file"] = copied
                backups.append(copied)
        # From here on the old note is wrong. If the unpacking stops halfway, the next run has to deploy again.
        deployment.write_down({"backups": backups})
        deployment.unpack(src)
        if backup:
            for path in backups[:-keep]:
                deployment.remove(path)
            backups = backups[-keep:]
        deployment.write_down({"checksum": checksum, "backups": backups})
    except CPanelError as error:
        module.fail_json(msg=f"The files were not deployed to {dest}: {error}", **result)
    module.exit_json(changed=True, **result)


if __name__ == "__main__":
    main()
