import os
from pathlib import Path
BASE_DIR = Path(__file__).resolve().parent.parent
SECRET_KEY = "trial"; DEBUG = True; ALLOWED_HOSTS = ["*"]; ROOT_URLCONF = "project.urls"; USE_TZ = True
INSTALLED_APPS = ["magazine", "wagtail.contrib.forms", "wagtail.contrib.redirects", "wagtail.embeds", "wagtail.sites", "wagtail.users", "wagtail.snippets", "wagtail.documents", "wagtail.images", "wagtail.search", "wagtail.admin", "wagtail", "modelcluster", "taggit",
    "django.contrib.admin", "django.contrib.auth", "django.contrib.contenttypes", "django.contrib.sessions", "django.contrib.messages", "django.contrib.staticfiles"]
try:
    import modelsearch; INSTALLED_APPS.insert(1, "modelsearch")
except ImportError: pass
if os.environ.get("NO_MS"): INSTALLED_APPS.remove("modelsearch")
MIDDLEWARE = ["django.contrib.sessions.middleware.SessionMiddleware", "django.middleware.common.CommonMiddleware", "django.contrib.auth.middleware.AuthenticationMiddleware", "django.contrib.messages.middleware.MessageMiddleware"]
TEMPLATES = [{"BACKEND": "django.template.backends.django.DjangoTemplates", "APP_DIRS": True, "OPTIONS": {"context_processors": ["django.template.context_processors.request", "django.contrib.auth.context_processors.auth", "django.contrib.messages.context_processors.messages"]}}]
DB = os.environ.get("DB", "sqlite")
if DB == "postgres": DATABASES = {"default": {"ENGINE": "django.db.backends.postgresql", "NAME": "trial", "USER": "postgres", "PASSWORD": "trial", "HOST": "127.0.0.1"}}
elif DB == "mariadb":
    import pymysql; pymysql.version_info = (2, 2, 7, "final", 0); pymysql.install_as_MySQLdb()
    DATABASES = {"default": {"ENGINE": "django.db.backends.mysql", "NAME": "trial", "USER": "root", "PASSWORD": "trial", "HOST": "127.0.0.1", "OPTIONS": {"charset": "utf8mb4"}}}
else: DATABASES = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": BASE_DIR / "db.sqlite3"}}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
LANGUAGE_CODE = "ar"; STATIC_URL = "/static/"; WAGTAIL_SITE_NAME = "trial"; WAGTAILADMIN_BASE_URL = "http://localhost"
WAGTAILSEARCH_BACKENDS = {"default": {"BACKEND": "wagtail.search.backends.database"}}
if os.environ.get("CONFIG", "-") not in ("-", "simple"): WAGTAILSEARCH_BACKENDS["default"]["SEARCH_CONFIG"] = os.environ["CONFIG"]
