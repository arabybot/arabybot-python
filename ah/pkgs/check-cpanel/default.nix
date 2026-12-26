{ lib, stdenvNoCC, fetchFromGitHub, python3 }:

stdenvNoCC.mkDerivation (finalAttrs: {
  pname = "check-cpanel";
  version = "1.0.0";

  src = fetchFromGitHub {
    owner = "arabyhost";
    repo = "check_cpanel";
    rev = "v${finalAttrs.version}";
    hash = "sha256-2/dcz81B2srbiyyTMdeiB/+qk+IBk8iyh2x1n1tl4QE=";
  };

  buildInputs = [ python3 ];

  installPhase = ''
    runHook preInstall
    install -Dm555 check_cpanel -t $out/bin
    install -Dm444 nagios/* -t $out/share/doc/check-cpanel/nagios
    install -Dm444 icinga2/* -t $out/share/doc/check-cpanel/icinga2
    runHook postInstall
  '';

  doInstallCheck = true;
  installCheckPhase = ''
    runHook preInstallCheck
    $out/bin/check_cpanel --help > /dev/null
    runHook postInstallCheck
  '';

  meta = {
    description = "Nagios and Icinga plugin for one cPanel hosting account: disk, files, bandwidth, mailboxes and certificates";
    homepage = "https://arabyhost.com/en/guides/monitor-cpanel-account/";
    changelog = "https://github.com/arabyhost/check_cpanel/blob/v${finalAttrs.version}/CHANGELOG.md";
    license = lib.licenses.gpl2Only;
    mainProgram = "check_cpanel";
    platforms = lib.platforms.all;
  };
})
