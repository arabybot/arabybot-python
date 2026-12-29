import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:whatsapp_otp_login/whatsapp_otp_login.dart';

void main() => runApp(const ExampleApp());

/// Stands in for your server: sends nothing, and every code is 482913.
/// The real one is `OtpBackend.http(Uri.parse('https://example.com/api/login'))`.
final demo = OtpBackend.from(
  send: (phone, language) async {
    await Future<void>.delayed(const Duration(milliseconds: 600));
    if (phone.length < 8) throw const OtpRefused(OtpReason.phone);
    return OtpRequest('demo', phone: phone);
  },
  check: (id, code) async {
    await Future<void>.delayed(const Duration(milliseconds: 600));
    if (code != '482913') throw const OtpRefused(OtpReason.wrong);
    return const OtpSession('a-token');
  },
);

class ExampleApp extends StatefulWidget {
  const ExampleApp({super.key});

  @override
  State<ExampleApp> createState() => _ExampleAppState();
}

class _ExampleAppState extends State<ExampleApp> {
  OtpSession? session;
  Locale locale = const Locale('en');

  @override
  Widget build(BuildContext context) => MaterialApp(
    theme: ThemeData(colorSchemeSeed: const Color(0xFF128C7E)),
    locale: locale,
    supportedLocales: const [Locale('en'), Locale('ar')],
    localizationsDelegates: GlobalMaterialLocalizations.delegates,
    home: Scaffold(
      appBar: AppBar(
        actions: [
          TextButton(
            onPressed: () => setState(
              () => locale = Locale(locale.languageCode == 'ar' ? 'en' : 'ar'),
            ),
            child: Text(locale.languageCode == 'ar' ? 'English' : 'العربية'),
          ),
        ],
      ),
      body: SafeArea(
        child: session == null
            ? WhatsAppOtpLogin(
                key: ValueKey(locale),
                backend: demo,
                onSignedIn: (session) => setState(() => this.session = session),
              )
            : Center(
                child: FilledButton(
                  onPressed: () => setState(() => session = null),
                  child: const Text('Sign out'),
                ),
              ),
      ),
    ),
  );
}
