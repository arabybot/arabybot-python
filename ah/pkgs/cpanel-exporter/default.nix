{ lib, buildGoModule, fetchFromGitHub }:

buildGoModule (finalAttrs: {
  pname = "cpanel-exporter";
  version = "1.0.0";

  src = fetchFromGitHub {
    owner = "arabyhost";
    repo = "cpanel_exporter";
    rev = "v${finalAttrs.version}";
    hash = "sha256-yjO9baCBn19k7CZCiVuGuNxvLeH8+DGH5rYZ9JAWlgQ=";
  };

  vendorHash = "sha256-grCjTKoTded0Sod7kxlJOcAdwhUQMdPEqs5fMALPklU=";

  meta = {
    description = "Prometheus exporter for cPanel hosting accounts";
    homepage = "https://arabyhost.com/en/guides/monitor-cpanel-account/";
    license = lib.licenses.asl20;
    mainProgram = "cpanel_exporter";
  };
})
