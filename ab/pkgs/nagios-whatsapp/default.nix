{ lib, stdenvNoCC, fetchFromGitHub, python3 }:

stdenvNoCC.mkDerivation (finalAttrs: {
  pname = "nagios-whatsapp";
  version = "1.0.0";

  src = fetchFromGitHub {
    owner = "arabybot";
    repo = "nagios-whatsapp";
    rev = finalAttrs.version;
    hash = "sha256-PRqnO54pJQvnx//9BodYiRn2bE2qHysQnz0NsDuVfwo=";
  };

  buildInputs = [ python3 ];

  installPhase = ''
    runHook preInstall
    install -Dm555 notify_whatsapp -t $out/bin
    install -Dm444 nagios/* -t $out/share/doc/nagios-whatsapp/nagios
    install -Dm444 icinga2/* -t $out/share/doc/nagios-whatsapp/icinga2
    runHook postInstall
  '';

  doInstallCheck = true;
  installCheckPhase = ''
    runHook preInstallCheck
    $out/bin/notify_whatsapp --help > /dev/null
    runHook postInstallCheck
  '';

  meta = {
    description = "Sends notifications of Nagios, Naemon and Icinga to WhatsApp through ArabyBot";
    homepage = "https://arabybot.com/integrations/nagios?lang=en";
    changelog = "https://github.com/arabybot/nagios-whatsapp/blob/${finalAttrs.version}/CHANGELOG.md";
    license = lib.licenses.mit;
    mainProgram = "notify_whatsapp";
    platforms = lib.platforms.all;
  };
})
