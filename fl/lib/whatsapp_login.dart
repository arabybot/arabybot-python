import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;

// Your own server, never ArabyBot: the two keys of the codes must not be inside an app.
const server = String.fromEnvironment('SERVER', defaultValue: 'https://api.example.com');

const messages = {
  'invalid_phone': 'راجع رقم الهاتف',
  'wrong_code': 'الرمز غير صحيح',
  'code_expired': 'انتهى هذا الرمز. اطلب رمزًا جديدًا',
  'wait': 'انتظر قليلًا ثم اطلب الرمز من جديد',
};

class WhatsAppLogin extends StatefulWidget {
  const WhatsAppLogin({super.key, required this.onSignedIn});
  final VoidCallback onSignedIn;

  @override
  State<WhatsAppLogin> createState() => _WhatsAppLoginState();
}

class _WhatsAppLoginState extends State<WhatsAppLogin> {
  final phone = TextEditingController();
  final code = TextEditingController();
  String? requestId, error;
  bool busy = false;
  int wait = 0;
  Timer? timer;

  @override
  void dispose() {
    timer?.cancel();
    phone.dispose();
    code.dispose();
    super.dispose();
  }

  Future<Map<String, dynamic>?> post(String path, Map<String, String?> fields) async {
    setState(() {
      busy = true;
      error = null;
    });
    try {
      final response = await http
          .post(Uri.parse('$server/auth/whatsapp/$path'),
              headers: {'Content-Type': 'application/json'}, body: jsonEncode(fields))
          .timeout(const Duration(seconds: 30));
      final answer = jsonDecode(response.body) as Map<String, dynamic>;
      if (response.statusCode == 200) return answer;
      error = messages[answer['error']] ?? 'الخدمة غير متاحة الآن';
    } catch (_) {
      error = 'لا يوجد اتصال. حاول مرة أخرى';
    } finally {
      if (mounted) setState(() => busy = false);
    }
    return null;
  }

  Future<void> send() async {
    final answer = await post('send', {'phone': phone.text});
    if (answer == null || !mounted) return;
    setState(() {
      requestId = answer['requestId'] as String;
      code.clear();
      wait = 60;
    });
    timer?.cancel();
    timer = Timer.periodic(const Duration(seconds: 1), (t) {
      setState(() => wait--);
      if (wait <= 0) t.cancel();
    });
  }

  Future<void> check() async {
    final answer = await post('check', {'requestId': requestId, 'code': code.text});
    if (answer == null) return;
    await const FlutterSecureStorage().write(key: 'token', value: answer['token'] as String);
    if (mounted) widget.onSignedIn();
  }

  // The message has a button that copies the code: one tap here brings it back.
  Future<void> paste() async {
    final copied = await Clipboard.getData(Clipboard.kTextPlain);
    code.text = copied?.text?.trim() ?? '';
    if (code.text.length == 6) await check();
  }

  @override
  Widget build(BuildContext context) {
    final asking = requestId == null;
    return Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 16,
        children: [
          Text(asking ? 'الدخول برقم واتساب' : 'اكتب الرمز الذي وصلك على واتساب',
              style: Theme.of(context).textTheme.titleLarge),
          TextField(
            key: ValueKey(asking),
            controller: asking ? phone : code,
            autofocus: true,
            // Not FilteringTextInputFormatter.digitsOnly: it refuses Arabic digits. The server reads both.
            keyboardType: asking ? TextInputType.phone : TextInputType.number,
            textDirection: TextDirection.ltr,
            decoration: InputDecoration(
              border: const OutlineInputBorder(),
              labelText: asking ? 'رقم الهاتف' : 'الرمز',
              errorText: error,
              suffixIcon: asking
                  ? null
                  : IconButton(onPressed: paste, tooltip: 'لصق الرمز', icon: const Icon(Icons.content_paste)),
            ),
            onSubmitted: (_) => asking ? send() : check(),
          ),
          FilledButton(
            onPressed: busy ? null : (asking ? send : check),
            child: Text(asking ? 'أرسل الرمز على واتساب' : 'دخول'),
          ),
          if (!asking) ...[
            TextButton(
              onPressed: busy || wait > 0 ? null : send,
              child: Text(wait > 0 ? 'رمز جديد بعد $wait ثانية' : 'أرسل رمزًا جديدًا'),
            ),
            TextButton(
              onPressed: () => setState(() => requestId = error = null),
              child: const Text('تغيير الرقم'),
            ),
          ],
        ],
      ),
    );
  }
}
