{ lib, stdenvNoCC, fetchFromGitHub, makeWrapper, nodejs }:

stdenvNoCC.mkDerivation (finalAttrs: {
  pname = "website-sbom";
  version = "1.0.0";

  src = fetchFromGitHub {
    owner = "arabyhost";
    repo = "website-sbom";
    rev = "v${finalAttrs.version}";
    hash = "sha256-ZbPQLXvJNsWCMzNx1WIg8Os5WVz/A1wBavB4yTBqXVM=";
  };

  nativeBuildInputs = [ makeWrapper ];

  installPhase = ''
    runHook preInstall
    mkdir -p $out/lib/website-sbom
    cp -r bin dist package.json LICENSE $out/lib/website-sbom
    makeWrapper ${lib.getExe nodejs} $out/bin/website-sbom --add-flags $out/lib/website-sbom/bin/website-sbom.mjs
    runHook postInstall
  '';

  meta = {
    description = "Writes an SPDX document from composer.lock, package-lock.json or a WordPress plugin list, and lists known vulnerabilities";
    homepage = "https://arabyhost.com/en/tools/sbom-generator/";
    license = lib.licenses.mit;
    mainProgram = "website-sbom";
    platforms = lib.platforms.all;
  };
})
