{ lib, buildPythonPackage, fetchFromGitHub, setuptools, django }:

buildPythonPackage rec {
  pname = "django-arabic-search";
  version = "1.0.1";
  pyproject = true;

  src = fetchFromGitHub {
    owner = "arabybot";
    repo = "django-arabic-search";
    rev = version;
    hash = "sha256-Ztao5WIgHrLBVE+0Q/OdUU9Sd5+SkRzQvAKtLkVZfuA=";
  };

  build-system = [ setuptools ];
  dependencies = [ django ];
  ## nixpkgs may still hold an older long-term release of Django
  pythonRelaxDeps = [ "Django" ];
  pythonImportsCheck = [ "arabic_search" ];

  meta = {
    description = "Arabic search for Django: a lookup that finds one spelling when somebody types another";
    homepage = "https://arabybot.com/guides/arabic-search-django";
    license = lib.licenses.mit;
  };
}
