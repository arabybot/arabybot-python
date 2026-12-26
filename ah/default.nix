{ pkgs ? import <nixpkgs> { } }:

{
  check-cpanel = pkgs.callPackage ./pkgs/check-cpanel { };
  cpanel-exporter = pkgs.callPackage ./pkgs/cpanel-exporter { };
  dns-zone-check = pkgs.callPackage ./pkgs/dns-zone-check { };
  rack-kufi = pkgs.callPackage ./pkgs/rack-kufi { };
  website-sbom = pkgs.callPackage ./pkgs/website-sbom { };
}
