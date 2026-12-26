{ lib, stdenvNoCC, fetchFromGitHub }:

stdenvNoCC.mkDerivation (finalAttrs: {
  pname = "araby-pixel";
  version = "1.000";

  src = fetchFromGitHub {
    owner = "arabybot";
    repo = "araby-pixel";
    rev = "v${finalAttrs.version}";
    hash = "sha256-zu5O/HdWWtmazNkIq4L2fbb6cpBObTU0+7703febUdc=";
  };

  installPhase = ''
    runHook preInstall
    install -Dm444 fonts/*.ttf -t $out/share/fonts/truetype
    install -Dm444 fonts/*.woff2 -t $out/share/fonts/woff2
    runHook postInstall
  '';

  meta = {
    description = "Pixel typeface whose Arabic letters join, with Latin letters and three sets of digits";
    homepage = "https://arabybot.com/tools/arabic-pixel-font?lang=en";
    changelog = "https://github.com/arabybot/araby-pixel/blob/v${finalAttrs.version}/CHANGELOG.md";
    license = lib.licenses.ofl;
    platforms = lib.platforms.all;
  };
})
