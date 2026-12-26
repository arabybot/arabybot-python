{ lib, python3Packages, fetchFromGitHub }:

python3Packages.buildPythonApplication rec {
  pname = "dns-zone-check";
  version = "1.1.0";
  pyproject = true;

  src = fetchFromGitHub {
    owner = "arabyhost";
    repo = "dns-zone-check";
    rev = version;
    hash = "sha256-gW14wFWE7NhdVbEPZqwkeH5miYopTzibEwgQQM6TJ7g=";
  };

  build-system = [ python3Packages.setuptools ];
  pythonImportsCheck = [ "dnszone" ];

  meta = {
    description = "Finds the mistakes in a DNS zone file before they are live: names, CNAME, MX, SPF, DKIM and DMARC";
    homepage = "https://arabyhost.com/en/tools/zone-file-checker/";
    license = lib.licenses.mit;
    mainProgram = "dns-zone-check";
  };
}
