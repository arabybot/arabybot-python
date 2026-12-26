{
  description = "Nix packages of ArabyBot: Arabic text tools and WhatsApp notifications";
  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixpkgs-unstable";
  outputs = { self, nixpkgs }:
    let
      forAllSystems = nixpkgs.lib.genAttrs [ "x86_64-linux" "aarch64-linux" "aarch64-darwin" ];
    in
    {
      packages = forAllSystems (system:
        nixpkgs.lib.filterAttrs (_: nixpkgs.lib.isDerivation) (import ./default.nix { pkgs = nixpkgs.legacyPackages.${system}; }));
    };
}
