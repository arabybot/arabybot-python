{ lib, stdenvNoCC, fetchFromGitHub, makeWrapper, nodejs }:

stdenvNoCC.mkDerivation (finalAttrs: {
  pname = "franco-arabic";
  version = "1.1.0";

  src = fetchFromGitHub {
    owner = "arabybot";
    repo = "franco-arabic";
    rev = finalAttrs.version;
    hash = "sha256-tt29WlZfJR6kmd00rxMolX35Not6TzaBoE/YD7F+9oI=";
  };

  nativeBuildInputs = [ makeWrapper ];
  nativeCheckInputs = [ nodejs ];
  doCheck = true;

  checkPhase = ''
    runHook preCheck
    node test/score.js
    runHook postCheck
  '';

  installPhase = ''
    runHook preInstall
    install -Dm444 franco.js index.js cli.js words.txt package.json LICENSE NOTICE -t $out/lib/franco-arabic
    makeWrapper ${lib.getExe nodejs} $out/bin/franco-arabic --add-flags $out/lib/franco-arabic/cli.js
    runHook postInstall
  '';

  meta = {
    description = "Turns Franco Arabic (Arabizi, the Arabic chat alphabet) into Arabic script, offline";
    homepage = "https://arabybot.com/tools/franco-to-arabic?lang=en";
    license = with lib.licenses; [ mit cc-by-sa-40 ];
    mainProgram = "franco-arabic";
    platforms = lib.platforms.all;
  };
})
