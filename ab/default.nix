{ pkgs ? import <nixpkgs> { } }:

{
  araby-pixel = pkgs.callPackage ./pkgs/araby-pixel { };
  franco-arabic = pkgs.callPackage ./pkgs/franco-arabic { };
  nagios-whatsapp = pkgs.callPackage ./pkgs/nagios-whatsapp { };
  arabybot-python = pkgs.python3Packages.callPackage ./pkgs/arabybot-python { };
  django-arabic-search = pkgs.python3Packages.callPackage ./pkgs/django-arabic-search { };
}
