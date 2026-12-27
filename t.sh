mkdir -p ../out/dox; O=$PWD/../out
sudo apt-get update -qq > /dev/null 2>&1; sudo apt-get install -y -qq gnuplot-nox fonts-dejavu fonts-noto-core lua5.4 poppler-utils librsvg2-bin ghostscript > /dev/null 2>&1
gnuplot --version; gnuplot -e 'set terminal' 2>&1 | head -60 > $O/terminals.txt; wc -l < $O/terminals.txt
V=$(curl -sI https://github.com/doxygen/doxygen/releases/latest | tr -d '\r' | awk 'tolower($1)=="location:"{print $2}'); echo "$V"
curl -sfLO https://github.com/doxygen/doxygen/releases/download/Release_1_18_0/doxygen-1.18.0.linux.bin.tar.gz && tar xzf doxygen-1.18.0.linux.bin.tar.gz; D=$PWD/doxygen-1.18.0/bin/doxygen; $D -v
mkdir -p src; cat > src/invoice.h <<'C'
/** @file
 *  @brief حساب الفاتورة. */
/** @brief فاتورة واحدة لعميل.
 *
 *  تحسب الفئة المجموع ثم تضيف الضريبة. استخدم `Invoice::total()` بعد إضافة البنود.
 *  - البند الأول
 *  - البند الثاني
 *
 *  @note لا تستدعِ total() قبل إضافة بند واحد على الأقل.
 *  @warning القيمة بالجنيه، لا بالقرش.
 */
class Invoice {
public:
  /** @brief تضيف بندًا إلى الفاتورة.
   *  @param name اسم البند.
   *  @param price السعر قبل الضريبة.
   *  @return عدد البنود بعد الإضافة.
   *  @code
   *  Invoice i; i.add("قلم", 5);
   *  @endcode */
  int add(const char *name, double price);
  double total() const; ///< المجموع مع الضريبة.
};
/** @brief فاتورة ضريبية. */
class TaxInvoice : public Invoice { public: int tax; /**< نسبة الضريبة. */ };
C
cat > src/main.md <<'C'
# مكتبة الفواتير {#mainpage}

هذه مكتبة صغيرة لحساب الفواتير. ابدأ من الفئة Invoice.

| العمود | المعنى |
|---|---|
| name | اسم البند |
| price | السعر |

1. أنشئ فاتورة
2. أضف البنود

@section use الاستخدام
نص بعد العنوان.
C
for t in YES NO; do $D -g d.cfg > /dev/null; { echo "PROJECT_NAME=\"مكتبة الفواتير\""; echo 'PROJECT_BRIEF="حساب الفواتير والضريبة"'; echo OUTPUT_LANGUAGE=Arabic; echo INPUT=src; echo GENERATE_LATEX=NO; echo HTML_OUTPUT=html-$t; echo GENERATE_TREEVIEW=$t; echo HAVE_DOT=NO; echo QUIET=YES; } >> d.cfg; $D d.cfg 2>&1 | head -5; cp -r html-$t $O/dox/; done
grep -o '<html[^>]*>' html-YES/index.html; grep -ciE 'rtl|direction' html-YES/doxygen.css; grep -niE 'rtl|direction' html-YES/*.css | head -40
$D -x_noenv d.cfg 2>/dev/null | head -3; $D -g - | grep -iE 'DIRECTION|LANGUAGE' | head
