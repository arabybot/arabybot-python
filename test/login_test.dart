import 'dart:convert';
import 'dart:io';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:whatsapp_otp_login/whatsapp_otp_login.dart';

/// Stands in for a server with the Laravel package: the code is 482913.
class Server {
  final calls = <(String, Map<String, dynamic>)>[];
  http.Response Function(String path)? instead;

  late final client = MockClient((request) async {
    final path = request.url.path;
    calls.add((path, jsonDecode(request.body) as Map<String, dynamic>));
    final other = instead?.call(path);
    if (other != null) return other;
    if (path.endsWith('/send')) {
      return json(200, {'request_id': 'r1', 'phone': '+201001234567'});
    }
    return calls.last.$2['code'] == '482913'
        ? json(200, {
            'token': 't1',
            'user': {'id': 7, 'name': 'سارة'},
          })
        : json(422, {'reason': 'wrong', 'message': 'server words'});
  });

  static http.Response json(int status, Object body) =>
      http.Response.bytes(utf8.encode(jsonEncode(body)), status);
}

void main() {
  late Server server;
  late List<OtpSession> sessions;

  setUpAll(() async {
    final font = File('test/fonts/Zain-Regular.ttf').readAsBytesSync();
    for (final family in ['Roboto', '.SF UI Text']) {
      await (FontLoader(
        family,
      )..addFont(Future.value(ByteData.view(font.buffer)))).load();
    }
    final root = Platform.environment['FLUTTER_ROOT'];
    final icons = File(
      '$root/bin/cache/artifacts/material_fonts/MaterialIcons-Regular.otf',
    ).readAsBytesSync();
    await (FontLoader(
      'MaterialIcons',
    )..addFont(Future.value(ByteData.view(icons.buffer)))).load();
  });

  setUp(() {
    server = Server();
    sessions = [];
  });

  Future<void> open(
    WidgetTester tester, {
    TextDirection direction = TextDirection.ltr,
    OtpBackend? backend,
  }) async {
    tester.view.physicalSize = const Size(780, 780);
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      MaterialApp(
        debugShowCheckedModeBanner: false,
        theme: ThemeData(colorSchemeSeed: const Color(0xFF128C7E)),
        builder: (_, child) =>
            Directionality(textDirection: direction, child: child!),
        home: Scaffold(
          body: SafeArea(
            child: WhatsAppOtpLogin(
              backend:
                  backend ??
                  OtpBackend.http(
                    Uri.parse('https://example.com/api/login'),
                    client: server.client,
                    device: 'Pixel',
                  ),
              onSignedIn: sessions.add,
            ),
          ),
        ),
      ),
    );
  }

  Future<void> tap(WidgetTester tester, String text) async {
    await tester.tap(find.text(text));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));
  }

  void clipboard(WidgetTester tester, String? text) =>
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        (call) async => call.method == 'Clipboard.getData' && text != null
            ? <String, dynamic>{'text': text}
            : null,
      );

  testWidgets('a number, a wrong code, and the pasted code', (tester) async {
    await open(tester);
    await tester.enterText(find.byType(TextField), '0100 123 4567');
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));
    await expectLater(
      find.byType(MaterialApp),
      matchesGoldenFile('goldens/phone.png'),
    );
    await tap(tester, 'Send the code on WhatsApp');
    expect(server.calls.last.$1, '/api/login/send');
    expect(server.calls.last.$2, {'phone': '0100 123 4567', 'language': 'en'});
    expect(find.textContaining('+201001234567'), findsOneWidget);

    await tester.enterText(find.byType(TextField), '111111');
    await tap(tester, 'Sign in');
    expect(find.text('This code is wrong.'), findsOneWidget);
    expect(sessions, isEmpty);

    clipboard(tester, ' 482 913\n');
    await tester.tap(find.byIcon(Icons.content_paste));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));
    expect(server.calls.last.$2, {
      'request_id': 'r1',
      'code': '482913',
      'device': 'Pixel',
      'language': 'en',
    });
    expect(sessions.single.token, 't1');
    expect(sessions.single.user?['name'], 'سارة');
    await tester.pump(const Duration(seconds: 1));
    await expectLater(
      find.byType(MaterialApp),
      matchesGoldenFile('goldens/code.png'),
    );
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('Arabic, with Arabic digits', (tester) async {
    await open(tester, direction: TextDirection.rtl);
    await tester.enterText(find.byType(TextField), '٠١٠٠١٢٣٤٥٦٧');
    await tap(tester, 'أرسل الرمز على واتساب');
    expect(server.calls.last.$2['language'], 'ar');
    await tester.enterText(find.byType(TextField), '٤٨٢٩١٣');
    await tester.pump(const Duration(milliseconds: 300));
    await expectLater(
      find.byType(MaterialApp),
      matchesGoldenFile('goldens/arabic.png'),
    );
    await tap(tester, 'دخول');
    expect(server.calls.last.$2['code'], '482913');
    expect(sessions, hasLength(1));
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('a new code after a minute, and another number', (tester) async {
    await open(tester);
    await tester.enterText(find.byType(TextField), '01001234567');
    await tap(tester, 'Send the code on WhatsApp');
    await tester.tap(find.textContaining('New code in'));
    expect(server.calls, hasLength(1));
    for (var i = 0; i < 61; i++) {
      await tester.pump(const Duration(seconds: 1));
    }
    await tap(tester, 'Send a new code');
    expect(server.calls, hasLength(2));
    await tap(tester, 'Use another number');
    expect(find.text('01001234567'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('what a person reads', (tester) async {
    await open(tester);
    Future<void> sees(http.Response answer, String text) async {
      server.instead = (_) => answer;
      await tester.enterText(find.byType(TextField), '01001234567');
      await tap(tester, 'Send the code on WhatsApp');
      expect(find.text(text), findsOneWidget, reason: answer.body);
    }

    await sees(
      Server.json(422, {
        'message': 'x',
        'errors': {
          'phone': ['x'],
        },
      }),
      'Check the phone number.',
    );
    await sees(
      Server.json(429, {'reason': 'wait', 'retry_after': 20}),
      'Wait a little, then ask for the code again.',
    );
    await sees(
      Server.json(422, {
        'reason': 'no_account',
        'message': 'There is no account with this number.',
      }),
      'There is no account with this number.',
    );
    await sees(
      Server.json(500, {'message': 'SQLSTATE[42S02]'}),
      'This does not work right now. Try again later.',
    );
    await sees(
      http.Response('<html>', 502),
      'This does not work right now. Try again later.',
    );
    server.instead = (_) => throw const SocketException('offline');
    await tap(tester, 'Send the code on WhatsApp');
    expect(find.text('No connection. Try again.'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('two functions of your own, and a mistake in them', (
    tester,
  ) async {
    await open(
      tester,
      backend: OtpBackend.from(
        send: (phone, language) async => OtpRequest('$phone $language'),
        check: (id, code) async =>
            code == '0' ? throw StateError('mistake') : OtpSession('$id $code'),
      ),
    );
    await tester.enterText(find.byType(TextField), '01001234567');
    await tap(tester, 'Send the code on WhatsApp');
    expect(find.textContaining('01001234567'), findsOneWidget);
    await tester.enterText(find.byType(TextField), '0');
    await tap(tester, 'Sign in');
    expect(tester.takeException(), isStateError);
    expect(find.textContaining('does not work right now'), findsOneWidget);
    await tester.enterText(find.byType(TextField), '482913');
    await tap(tester, 'Sign in');
    expect(sessions.single.token, '01001234567 en 482913');
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('closed while the server is asked', (tester) async {
    await open(
      tester,
      backend: OtpBackend.from(
        send: (phone, language) =>
            Future.delayed(const Duration(seconds: 2), () => OtpRequest(phone)),
        check: (id, code) async => OtpSession(id),
      ),
    );
    await tester.enterText(find.byType(TextField), '01001234567');
    await tap(tester, 'Send the code on WhatsApp');
    await tester.pumpWidget(const SizedBox());
    await tester.pump(const Duration(seconds: 3));
  });

  test('both languages have a sentence for each reason', () {
    for (final words in [OtpStrings.english, OtpStrings.arabic]) {
      expect(words.refusals.keys.toSet(), OtpReason.values.toSet());
    }
  });
}
