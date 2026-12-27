/** @file invoice.h
 *  @brief الفواتير وبنودها.
 *  @author فريق المكتبة
 *  @date ديسمبر 2026 */
#ifndef INVOICE_H
#define INVOICE_H
#include <string>
/** @defgroup billing الفوترة
 *  @brief كل ما يخص الفواتير.
 *
 *  تبدأ أي فاتورة بإنشاء كائن من Invoice ثم إضافة البنود إليه.
 *  @{ */
/// نسبة الضريبة الافتراضية (14%).
#define DEFAULT_TAX 14
/** @brief حالة الفاتورة.
 *
 *  تتغير الحالة بالترتيب، ولا ترجع إلى الخلف. */
enum class Status {
  Draft,   ///< مسودة لم تُرسل بعد.
  Sent,    ///< أُرسلت إلى العميل.
  Paid = 5 ///< مدفوعة بالكامل (راجع Invoice::pay()).
};
/** @brief فاتورة واحدة لعميل.
 *
 *  تحسب الفئة المجموع ثم تضيف الضريبة. استخدم `Invoice::total()` بعد إضافة البنود، ولا تستخدم `double` مع الأرقام الكبيرة.
 *  - البند الأول: اسم وسعر
 *  - البند الثاني، وتحته:
 *    - خصم على البند
 *    - ضريبة على البند
 *  1. أنشئ الفاتورة
 *  2. أضف البنود
 *
 *  @note لا تستدعِ total() قبل إضافة بند واحد على الأقل.
 *  @warning القيمة بالجنيه، لا بالقرش.
 *  @bug لا يُقرَّب الرقم الثالث بعد الفاصلة.
 *  @todo إضافة عملة ثانية مثل USD.
 *  @deprecated استخدم TaxInvoice بدلًا منها.
 *  @see TaxInvoice, Status
 *  @test جُرّبت على 500 فاتورة.
 *  @attention لا تُعدّل الفاتورة بعد إرسالها.
 *  @since 2.1
 */
class Invoice {
public:
  /** @brief تنشئ فاتورة فارغة. @param customer اسم العميل. */
  explicit Invoice(const std::string &customer);
  virtual ~Invoice();
  /** @brief تضيف بندًا إلى الفاتورة.
   *
   *  يُحسب السعر كما هو، ولا تُضاف الضريبة إلا في total().
   *  @param[in] name اسم البند كما يظهر في الفاتورة، مثل «قلم أزرق».
   *  @param[in] price السعر قبل الضريبة (أكبر من 0).
   *  @param[out] error رسالة الخطأ إن وُجد.
   *  @tparam T نوع الرقم.
   *  @return عدد البنود بعد الإضافة.
   *  @retval 0 لم يُضف شيء.
   *  @retval -1 السعر غير صالح.
   *  @throws std::invalid_argument إذا كان السعر أقل من 0.
   *  @pre الفاتورة في حالة Status::Draft.
   *  @code{.cpp}
   *  Invoice i("شركة النور");
   *  i.add<double>("قلم", 5, nullptr); // بند واحد
   *  @endcode */
  template <typename T> int add(const char *name, T price, std::string *error);
  double total() const;                 ///< المجموع مع الضريبة.
  virtual bool pay(double amount) = 0;  ///< تسجيل دفعة. @param amount المبلغ المدفوع.
protected:
  Status status; ///< الحالة الآن.
private:
  int count; ///< عدد البنود.
};
/** @brief فاتورة ضريبية فيها رقم تسجيل. */
class TaxInvoice : public Invoice {
public:
  using Invoice::Invoice;
  bool pay(double amount) override; ///< دفعة مع إيصال.
  int tax = DEFAULT_TAX;            /**< نسبة الضريبة. */
  static TaxInvoice *last();        ///< آخر فاتورة.
};
/** @} */
/** @brief أدوات صغيرة. */
namespace tools {
/// تكتب المبلغ بالحروف، مثل «خمسة جنيهات». @param n المبلغ. @return النص.
std::string words(long n);
/// بيانات العميل.
struct Customer { std::string name; ///< الاسم الكامل.
  std::string phone; ///< رقم الهاتف مع مفتاح الدولة (+20). 
};
}
#endif
