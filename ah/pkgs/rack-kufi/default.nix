{ lib, stdenvNoCC, fetchFromGitHub }:

stdenvNoCC.mkDerivation (finalAttrs: {
  pname = "rack-kufi";
  version = "1.000";

  src = fetchFromGitHub {
    owner = "arabyhost";
    repo = "rack-kufi";
    rev = "v${finalAttrs.version}";
    hash = "sha256-EtYR2ZPqOM/TxEDQaWNxQaD5uEZpuIidmGd67Ok0rbU=";
  };

  installPhase = ''
    runHook preInstall
    install -Dm444 fonts/*.ttf -t $out/share/fonts/truetype
    install -Dm444 fonts/*.woff2 -t $out/share/fonts/woff2
    runHook postInstall
  '';

  meta = {
    description = "Square Kufic display typeface drawn like the units of a server rack";
    homepage = "https://arabyhost.com/en/tools/kufi-text/";
    changelog = "https://github.com/arabyhost/rack-kufi/blob/v${finalAttrs.version}/CHANGELOG.md";
    license = lib.licenses.ofl;
    platforms = lib.platforms.all;
  };
})
