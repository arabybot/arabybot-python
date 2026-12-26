{ lib, buildPythonPackage, fetchFromGitHub, setuptools, pythonOlder }:

buildPythonPackage rec {
  pname = "arabybot";
  version = "1.0.0";
  pyproject = true;
  disabled = pythonOlder "3.8";

  src = fetchFromGitHub {
    owner = "arabybot";
    repo = "arabybot-python";
    rev = version;
    hash = "sha256-t0VXSdhLaMGDMn4Bv8BlaKuNQjELrL6L6/2SV4MQ11I=";
  };

  build-system = [ setuptools ];
  pythonImportsCheck = [ "arabybot" ];

  meta = {
    description = "Python client of ArabyBot: WhatsApp messages, templates, verification codes and the store API";
    homepage = "https://arabybot.com/developers?lang=en";
    license = lib.licenses.mit;
  };
}
