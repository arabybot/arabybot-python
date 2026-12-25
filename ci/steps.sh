ev "$A.menu.open()" > /dev/null; sleep 2; shot empty
for t in "ezayak ya basha 3amel eh" "wa7ashteny awy, hanetkabel emta?"; do
  xdotool key ctrl+a; xdotool type --delay 40 "$t"; sleep 1.5
  echo "$t -> $(ev "$A._arabic.get_text()")"
  echo "choices: $(ev "JSON.stringify($A._choices.get_children().map(b=>b.label))")"; n=$((n+1)); shot typed$n
done; shot typed
ev "$A._choices.get_children().pop().emit('clicked',1); 1" > /dev/null; sleep 1; echo "after a choice: $(ev "$A._arabic.get_text()")"; shot chosen
xdotool key Return; sleep 1; echo "copied: $(timeout 5 xclip -o -selection clipboard)"; echo "open: $(ev "String($A.menu.isOpen)")"
C=$(ls ~/.config/cinnamon/spices/$U/*.json | head -1); sed -i '/"shortcut"/,/}/s/"value": ""/"value": "<Primary><Alt>f"/' "$C"; grep -c 'Alt>f' "$C"; sleep 2; echo "key known: $(ev "String(imports.ui.main.keybindingManager._lookupEntry('franco-arabic-open')[1]?.bindings)")"
xdotool key ctrl+alt+f; sleep 1; echo "opened by the shortcut: $(ev "String($A.menu.isOpen)")"
ev "imports.gi.Gio.Settings.new('org.cinnamon').set_strv('enabled-applets',['panel1:left:0:menu@cinnamon.org:0'])" > /dev/null; sleep 3; echo "still running: $(ev "String(!!$A)")"
