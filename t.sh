python3 -m venv v && . v/bin/activate && pip -q install django-arabic-search dns-zone-check 2>&1 | tail -2; pip list 2>/dev/null | grep -iE 'django|dns'; python --version
echo "== zone"; dns-zone-check example.com.zone; echo "exit $?"; echo "== sarif"; dns-zone-check --format sarif example.com.zone | head -c 300; echo; dns-zone-check --help
echo "== django"; python dj.py
