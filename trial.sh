# builds both Nix repositories on two channels, as NUR and as a flake
W=$PWD; mkdir -p ../out; O=$(cd ../out; pwd); X="--extra-experimental-features nix-command --extra-experimental-features flakes"
for c in nixpkgs-unstable nixos-26.05; do
  export NIX_PATH=nixpkgs=https://github.com/NixOS/nixpkgs/archive/refs/heads/$c.tar.gz
  P=$(nix-instantiate --find-file nixpkgs)
  for b in ab ah; do
    cd $W/$b
    nix-env -f . -qa \* --meta --xml --option restrict-eval true --option allow-import-from-derivation true --drv-path --show-trace -I nixpkgs=$P -I $PWD > $O/eval-$c-$b.xml 2> $O/eval-$c-$b.txt
    echo "$c $b evaluation exit $?" >> $O/sum.txt
    for p in $(ls pkgs); do
      nix-build -A $p -o $W/../r-$c-$p > $O/build-$c-$p.txt 2>&1
      echo "$c $b $p exit $? $(grep -oE 'got: +sha256-[^ ]+' $O/build-$c-$p.txt | head -1)" >> $O/sum.txt
    done
  done
done
R=$W/../r-nixpkgs-unstable
for b in ab ah; do
  cd $W/$b; nix $X flake check path:. > $O/flake-$b.txt 2>&1; echo "flake $b $?" >> $O/sum.txt
done
cd $W/ab; nix $X run path:.#franco-arabic -- "sabah el kheir" >> $O/sum.txt 2>&1
echo "ezayak" | $R-franco-arabic/bin/franco-arabic >> $O/sum.txt 2>&1
printf '$ORIGIN example.com.\n$TTL 3600\n@ IN SOA ns1.example.com. h.example.com. 1 2 3 4 5\n@ IN NS ns1.example.com.\nns1 IN A 192.0.2.1\nwww IN CNAME a\nwww IN A 192.0.2.2\n' > $W/z.zone
$R-dns-zone-check/bin/dns-zone-check $W/z.zone >> $O/sum.txt 2>&1
$R-website-sbom/bin/website-sbom --help 2>&1 | head -5 >> $O/sum.txt
ls $R-araby-pixel/share/fonts/* $R-rack-kufi/share/fonts/* >> $O/sum.txt
