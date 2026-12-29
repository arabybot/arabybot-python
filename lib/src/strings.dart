import 'backend.dart';

/// The words of the login. [english] and [arabic] are ready; make your own to
/// say it another way or in another language.
class OtpStrings {
  /// Creates the words of the login.
  const OtpStrings({
    required this.language,
    required this.phoneTitle,
    required this.phoneLabel,
    required this.send,
    required this.codeTitle,
    required this.codeLabel,
    required this.enter,
    required this.paste,
    required this.again,
    required this.againIn,
    required this.change,
    required this.sentTo,
    required this.refusals,
  });

  /// The language of the WhatsApp message: `ar` or `en`.
  final String language;

  /// Above the field for the number.
  final String phoneTitle;

  /// The label of that field.
  final String phoneLabel;

  /// The button that sends the code.
  final String send;

  /// Above the field for the code.
  final String codeTitle;

  /// The label of that field.
  final String codeLabel;

  /// The button that signs in.
  final String enter;

  /// What the paste button says to screen readers and on a long press.
  final String paste;

  /// The button for a new code.
  final String again;

  /// The same button while the person has to wait.
  final String Function(int seconds) againIn;

  /// The button that goes back to the number.
  final String change;

  /// Says where the code went.
  final String Function(String phone) sentTo;

  /// A sentence for each reason.
  final Map<OtpReason, String> refusals;

  /// English.
  static final english = OtpStrings(
    language: 'en',
    phoneTitle: 'Sign in with WhatsApp',
    phoneLabel: 'Phone number',
    send: 'Send the code on WhatsApp',
    codeTitle: 'Type the code from WhatsApp',
    codeLabel: 'Code',
    enter: 'Sign in',
    paste: 'Paste the code',
    again: 'Send a new code',
    againIn: (seconds) => 'New code in $seconds s',
    change: 'Use another number',
    sentTo: (phone) => 'We sent it to \u2066$phone\u2069.',
    refusals: const {
      OtpReason.phone: 'Check the phone number.',
      OtpReason.wrong: 'This code is wrong.',
      OtpReason.expired: 'This code has expired. Ask for a new one.',
      OtpReason.tooMany: 'Too many tries. Ask for a new code.',
      OtpReason.wait: 'Wait a little, then ask for the code again.',
      OtpReason.offline: 'No connection. Try again.',
      OtpReason.unavailable: 'This does not work right now. Try again later.',
    },
  );

  /// Arabic.
  static final arabic = OtpStrings(
    language: 'ar',
    phoneTitle: 'الدخول برقم واتساب',
    phoneLabel: 'رقم الهاتف',
    send: 'أرسل الرمز على واتساب',
    codeTitle: 'اكتب الرمز الذي وصلك على واتساب',
    codeLabel: 'الرمز',
    enter: 'دخول',
    paste: 'لصق الرمز',
    again: 'أرسل رمزًا جديدًا',
    againIn: (seconds) => 'رمز جديد بعد $seconds ثانية',
    change: 'استخدم رقمًا آخر',
    sentTo: (phone) => 'أرسلناه إلى \u2066$phone\u2069.',
    refusals: const {
      OtpReason.phone: 'راجع رقم الهاتف.',
      OtpReason.wrong: 'هذا الرمز غير صحيح.',
      OtpReason.expired: 'انتهى هذا الرمز. اطلب رمزًا جديدًا.',
      OtpReason.tooMany: 'محاولات كثيرة. اطلب رمزًا جديدًا.',
      OtpReason.wait: 'انتظر قليلًا، ثم اطلب الرمز من جديد.',
      OtpReason.offline: 'لا يوجد اتصال. حاول مرة أخرى.',
      OtpReason.unavailable: 'الخدمة غير متاحة الآن. حاول لاحقًا.',
    },
  );
}
