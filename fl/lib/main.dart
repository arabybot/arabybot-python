import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;

import 'whatsapp_login.dart';

void main() => runApp(const MyApp());

class MyApp extends StatefulWidget {
  const MyApp({super.key});

  @override
  State<MyApp> createState() => _MyAppState();
}

class _MyAppState extends State<MyApp> {
  late Future<String?> phone = whoAmI();

  // The saved token goes with every request. A 401 means: ask for a code again.
  Future<String?> whoAmI() async {
    final token = await const FlutterSecureStorage().read(key: 'token');
    if (token == null) return null;
    final response = await http.get(Uri.parse('$server/me'), headers: {'Authorization': 'Bearer $token'});
    return response.statusCode == 200 ? jsonDecode(response.body)['phone'] as String : null;
  }

  @override
  Widget build(BuildContext context) => MaterialApp(
        theme: ThemeData(colorSchemeSeed: const Color(0xFF128C7E)),
        builder: (_, child) => Directionality(textDirection: TextDirection.rtl, child: child!),
        home: Scaffold(
          body: SafeArea(
            child: FutureBuilder(
              future: phone,
              builder: (context, answer) {
                if (answer.connectionState != ConnectionState.done) {
                  return const Center(child: CircularProgressIndicator());
                }
                final number = answer.data;
                if (number != null) return Center(child: Text('أهلًا بك، رقمك \u2066+$number\u2069'));
                return WhatsAppLogin(onSignedIn: () => setState(() => phone = whoAmI()));
              },
            ),
          ),
        ),
      );
}
