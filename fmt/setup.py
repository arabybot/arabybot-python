from pathlib import Path

from setuptools import setup
from setuptools.command.build_py import build_py


class BuildWithTranslations(build_py):
    """Compiles the translations with Babel, so gettext does not have to be installed."""

    def run(self):
        super().run()
        from babel.messages.mofile import write_mo
        from babel.messages.pofile import read_po

        for source in Path("pretix_arabybot/locale").glob("*/LC_MESSAGES/*.po"):
            target = source if self.editable_mode else Path(self.build_lib) / source
            target.parent.mkdir(parents=True, exist_ok=True)
            with source.open("rb") as po, target.with_suffix(".mo").open("wb") as mo:
                write_mo(mo, read_po(po))


setup(cmdclass={"build_py": BuildWithTranslations})
