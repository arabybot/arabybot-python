mkdir -p report
bash postfix/tests/real_postfix.sh > report/sum.txt 2>&1; echo "exit $?" >> report/sum.txt
