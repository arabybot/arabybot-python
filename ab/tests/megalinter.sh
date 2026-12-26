#!/bin/bash
# Runs the plugin in MegaLinter's own image, with the package built from this checkout, on one good file and one bad file.
set -eu
image=${1:-ghcr.io/oxsecurity/megalinter-ci_light:v10}
here=$(cd "$(dirname "$0")/.." && pwd)
work=$(mktemp -d)
pip wheel -q --no-deps -w "$work/pkg" "$here"
wheel=$(basename "$work"/pkg/*.whl)
mkdir -p "$work/templates" "$work/mega-linter-plugin-whatsapp-template"
cp "$here"/tests/files/*.json "$work/templates/"
echo '{"components": [{"name": "Button"}]}' > "$work/templates/other.json"
sed "s#\"whatsapp-template-lint==[0-9.]*\"#/tmp/lint/pkg/$wheel#" "$here/mega-linter-plugin-whatsapp-template/whatsapp-template.megalinter-descriptor.yml" > "$work/mega-linter-plugin-whatsapp-template/whatsapp-template.megalinter-descriptor.yml"
grep -q "/tmp/lint/pkg/$wheel" "$work"/mega-linter-plugin-*/*.yml
cat > "$work/.mega-linter.yml" <<C
PLUGINS: [file://mega-linter-plugin-whatsapp-template/whatsapp-template.megalinter-descriptor.yml]
ENABLE_LINTERS: [WHATSAPP_TEMPLATE_LINT]
SARIF_REPORTER: ${SARIF:-false}
VALIDATE_ALL_CODEBASE: true
C
run() {
  code=0
  docker run --rm -v "$work:/tmp/lint" -e DEFAULT_WORKSPACE=/tmp/lint "$image" > "$work/$1.log" 2>&1 || code=$?
  tail -45 "$work/$1.log"
  echo "== $1: exit $code"
}
run bad
test "$code" = 1
grep -qE "WHATSAPP" "$work/bad.log"
grep -rq "variable-edge" "$work/megalinter-reports" "$work/bad.log"
sudo rm -rf "$work/megalinter-reports" "$work/templates/bad.json" "$work/templates/broken.json"
run good
test "$code" = 0
echo "MegaLinter: the bad file fails the run and the good file passes"
