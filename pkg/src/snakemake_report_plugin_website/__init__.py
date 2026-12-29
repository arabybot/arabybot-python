"""Snakemake report plugin: the report as a folder that any web server can show."""

import re
import tempfile
from dataclasses import dataclass, field
from html import escape
from pathlib import Path
from typing import Optional
from zipfile import ZipFile

import bcrypt
from snakemake.logging import logger
from snakemake.report import html_reporter
from snakemake_interface_common.exceptions import WorkflowError
from snakemake_interface_report_plugins.reporter import ReporterBase
from snakemake_interface_report_plugins.settings import ReportSettingsBase

MARKER = ".snakemake-website"
NO_ROBOTS = '<meta name="robots" content="noindex, nofollow">'


@dataclass
class ReportSettings(ReportSettingsBase):
    path: Optional[Path] = field(
        default=None,
        metadata={
            "help": "Folder to write the website to. A website that this plugin wrote there before is replaced.",
            "env_var": False,
            "required": True,
        },
    )
    title: Optional[str] = field(
        default=None,
        metadata={"help": "Title of the page in the browser's tab.", "env_var": False, "required": False},
    )
    stylesheet_path: Optional[Path] = field(
        default=None,
        metadata={"help": "Path to a custom stylesheet for the report.", "env_var": False, "required": False},
    )
    user: Optional[str] = field(
        default=None,
        metadata={
            "help": "Ask visitors for this user name and for the password. Works on Apache and LiteSpeed.",
            "env_var": False,
            "required": False,
        },
    )
    password: Optional[str] = field(
        default=None,
        metadata={
            "help": "The password for the user. Better given as the environment variable.",
            "env_var": True,
            "required": False,
        },
    )
    htpasswd_path: Optional[str] = field(
        default=None,
        metadata={
            "help": "Full path that the password file will have on the web server, outside the public folder, "
            "for example /home/lab/report.htpasswd.",
            "env_var": False,
            "required": False,
        },
    )
    search_engines: bool = field(
        default=False,
        metadata={
            "help": "Let search engines list the report. By default, it asks them not to.",
            "env_var": False,
            "required": False,
        },
    )


class Reporter(ReporterBase):
    def __post_init__(self):
        self.folder = Path(self.settings.path).absolute()
        self.login = check_login(self.settings)
        check_folder(self.folder)

    def render(self):
        self.folder.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(prefix=f".{self.folder.name}-", dir=self.folder.parent) as tmp:
            new = self.write_site(Path(tmp))
            old = Path(tmp) / "old"
            if self.folder.exists():
                self.folder.rename(old)
            try:
                new.rename(self.folder)
            except OSError:
                if old.exists():
                    old.rename(self.folder)
                raise

        files = [f for f in self.folder.rglob("*") if f.is_file()]
        size = sum(f.stat().st_size for f in files) / 1e6
        logger.info(f"Website written to {self.settings.path}: {len(files)} files, {size:.1f} MB.")
        if self.login:
            password_file = self.folder.with_name(self.folder.name + ".htpasswd")
            password_file.write_text(self.login + "\n", encoding="utf-8")
            password_file.chmod(0o600)
            logger.info(f"Password file: {password_file}. Upload it to {self.settings.htpasswd_path} on the web server.")

    def write_site(self, tmp: Path) -> Path:
        """Let Snakemake write its own report, and turn the ZIP file into a website."""
        archive = tmp / "site.zip"
        settings = html_reporter.ReportSettings(path=archive, stylesheet_path=self.settings.stylesheet_path)
        html_reporter.Reporter(
            self.rules,
            self.results,
            self.configfiles,
            self.jobs,
            settings,
            self.workflow_description,
            self.dag,
            metadata=self.metadata,
        ).render()
        with ZipFile(archive) as zipped:
            zipped.extractall(tmp)
        archive.unlink()

        site = tmp / "site"
        page = (site / "report.html").read_text(encoding="utf-8")
        (site / "index.html").write_text(self.adjust(page), encoding="utf-8")
        (site / "report.html").unlink()
        (site / ".htaccess").write_text(self.htaccess(), encoding="utf-8")
        (site / MARKER).write_text("Written by snakemake-report-plugin-website. The next report replaces this folder.\n")
        # The web server is another user: it needs to read files that a strict umask would hide from it.
        site.chmod(0o755)
        for item in site.rglob("*"):
            item.chmod(0o755 if item.is_dir() else 0o644)
        return site

    def adjust(self, page: str) -> str:
        head, found, rest = page.partition("</head>")
        if self.settings.title:
            title = f"<title>{escape(self.settings.title)}</title>"
            head = re.sub("<title>.*?</title>", lambda _: title, head, count=1, flags=re.S)
        if not self.settings.search_engines:
            head = head.replace("<head>", f"<head>\n    {NO_ROBOTS}", 1)
        return head + found + rest

    def htaccess(self) -> str:
        lines = ["# Written by snakemake-report-plugin-website", "Options -Indexes", "DirectoryIndex index.html"]
        if not self.settings.search_engines:
            lines += ["<IfModule mod_headers.c>", '  Header set X-Robots-Tag "noindex, nofollow"', "</IfModule>"]
        if self.login:
            lines += [
                "AuthType Basic",
                'AuthName "Snakemake report"',
                f'AuthUserFile "{self.settings.htpasswd_path}"',
                "Require valid-user",
            ]
        return "\n".join(lines) + "\n"


def check_login(settings: ReportSettings) -> Optional[str]:
    """The line of the password file, or None if the report is open."""
    given = {"user": settings.user, "password": settings.password, "htpasswd-path": settings.htpasswd_path}
    if not any(given.values()):
        return None
    missing = [f"--report-website-{name}" for name, value in given.items() if not value]
    if missing:
        raise WorkflowError(
            f"To protect the report with a password, {' and '.join(missing)} must be given too. "
            "The password can also come from the environment variable SNAKEMAKE_REPORT_WEBSITE_PASSWORD."
        )
    if re.search(r"[:\s]", settings.user):
        raise WorkflowError("The user name for the report must not contain a colon or a space.")
    if not re.fullmatch(r'/[^"\r\n]*[^"\r\n/]', settings.htpasswd_path):
        raise WorkflowError(
            "--report-website-htpasswd-path must be the full path of the password file on the web server, "
            "for example /home/lab/report.htpasswd."
        )
    password = settings.password.encode()
    if len(password) > 72:
        raise WorkflowError("The password for the report is too long: bcrypt reads 72 bytes at most.")
    # Apache knows this very same hash under the name 2y.
    return settings.user + ":" + bcrypt.hashpw(password, bcrypt.gensalt(10)).decode().replace("$2b$", "$2y$", 1)


def check_folder(folder: Path) -> None:
    """Never replace anything that this plugin did not write."""
    if folder.is_symlink() or (folder.exists() and not folder.is_dir()):
        raise WorkflowError(f"{folder} exists and is not a folder. Please choose another --report-website-path.")
    if folder.exists() and any(folder.iterdir()) and not (folder / MARKER).is_file():
        raise WorkflowError(
            f"{folder} has files that this plugin did not write. Please choose another --report-website-path."
        )
