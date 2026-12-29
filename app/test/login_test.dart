// The real screen against the real server: start `npm run demo` in ../server first, then
// flutter test --dart-define=SERVER=http://127.0.0.1:3000 --update-goldens
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:login/main.dart';

Future<void> settle(WidgetTester t, [int ms = 700]) async {
  await t.runAsync(() => Future<void>.delayed(Duration(milliseconds: ms)));
  await t.pump();
  await t.pump(const Duration(milliseconds: 400));
}

/// waits in real time until the text is on the screen; says what is there when it never comes
Future<void> until(WidgetTester t, String text, [int seconds = 10]) async {
  for (var i = 0; i < seconds * 4; i++) {
    await settle(t, 250);
    if (find.textContaining(text).evaluate().isNotEmpty) return;
  }
  final seen = t.widgetList<Text>(find.byType(Text)).map((w) => w.data).join(' | ');
  fail('never saw «$text», only: $seen');
}

Future<void> tap(WidgetTester t, String text) async {
  await t.runAsync(() async => t.tap(find.text(text)));
  await settle(t);
}

void main() {
  setUpAll(() async {
    HttpOverrides.global = null;
    WidgetsApp.debugAllowBannerOverride = false;
    final font = File('test/fonts/Zain-Regular.ttf').readAsBytesSync();
    for (final family in ['Roboto', '.SF UI Text']) {
      await (FontLoader(family)..addFont(Future.value(ByteData.view(font.buffer)))).load();
    }
    final icons = File('${Platform.environment['FLUTTER_ROOT']}/bin/cache/artifacts/material_fonts/MaterialIcons-Regular.otf').readAsBytesSync();
    await (FontLoader('MaterialIcons')..addFont(Future.value(ByteData.view(icons.buffer)))).load();
  });
  setUp(() => FlutterSecureStorage.setMockInitialValues({}));

  Future<void> open(WidgetTester t) async {
    t.view.physicalSize = const Size(780, 1200);
    t.view.devicePixelRatio = 2;
    addTearDown(t.view.reset);
    await t.pumpWidget(const MyApp());
    await settle(t, 200);
  }

  testWidgets('sign in from Arabic digits, a wrong code, then the paste button', (t) async {
    await open(t);
    expect(find.text('الدخول برقم واتساب'), findsOneWidget);
    await t.enterText(find.byType(TextField), '٠١٠٠١٢٣٤٥٦٧');
    await t.pump();
    await expectLater(find.byType(MyApp), matchesGoldenFile('phone.png'));
    await tap(t, 'أرسل الرمز على واتساب');
    expect(find.text('اكتب الرمز الذي وصلك على واتساب'), findsOneWidget);
    expect(find.textContaining('رمز جديد بعد'), findsOneWidget);

    await t.enterText(find.byType(TextField), '٤٨٢٩');
    await t.pump();
    expect(find.text('٤٨٢٩'), findsOneWidget);
    await t.enterText(find.byType(TextField), '111111');
    await tap(t, 'دخول');
    expect(find.text('الرمز غير صحيح'), findsOneWidget);
    await expectLater(find.byType(MyApp), matchesGoldenFile('wrong.png'));

    t.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform,
        (call) async => call.method == 'Clipboard.getData' ? <String, dynamic>{'text': '482913'} : null);
    await t.runAsync(() async => t.tap(find.byIcon(Icons.content_paste)));
    await t.pump();
    await expectLater(find.byType(MyApp), matchesGoldenFile('code.png'));
    await until(t, '201001234567');
    expect(await const FlutterSecureStorage().read(key: 'token'), hasLength(43));

    await t.pumpWidget(const SizedBox());
    await t.pumpWidget(const MyApp());
    await until(t, '201001234567'); // still signed in after the app is opened again
    await expectLater(find.byType(MyApp), matchesGoldenFile('in.png'));
  });

  testWidgets('opened with no connection, and a token the server does not know', (t) async {
    FlutterSecureStorage.setMockInitialValues({'token': 'x' * 43});
    HttpOverrides.global = _Offline();
    await open(t);
    await until(t, 'لا يوجد اتصال');
    HttpOverrides.global = null;
    await t.runAsync(() async => t.tap(find.textContaining('لا يوجد اتصال')));
    await until(t, 'الدخول برقم واتساب');
  });

  testWidgets('asked too soon', (t) async {
    await open(t);
    await t.enterText(find.byType(TextField), '966555550000');
    await tap(t, 'أرسل الرمز على واتساب');
    expect(find.text('انتظر قليلًا ثم اطلب الرمز من جديد'), findsOneWidget);
  });

  testWidgets('a new code after a minute, and another number', (t) async {
    await open(t);
    await t.enterText(find.byType(TextField), '966555550001');
    await tap(t, 'أرسل الرمز على واتساب');
    await t.enterText(find.byType(TextField), '482913');
    await t.pump(const Duration(milliseconds: 400));
    await expectLater(find.byType(MyApp), matchesGoldenFile('sent.png'));
    await until(t, 'أرسل رمزًا جديدًا', 75);
    await tap(t, 'أرسل رمزًا جديدًا');
    expect(find.textContaining('رمز جديد بعد'), findsOneWidget);
    await tap(t, 'تغيير الرقم');
    expect(find.text('966555550001'), findsOneWidget);
    await t.pumpWidget(const SizedBox());
  });

  test('digitsOnly refuses Arabic digits', () {
    final kept = FilteringTextInputFormatter.digitsOnly
        .formatEditUpdate(TextEditingValue.empty, const TextEditingValue(text: '٤٨٢9'));
    expect(kept.text, '9');
  });
}

class _Offline extends HttpOverrides {
  @override
  HttpClient createHttpClient(SecurityContext? context) => throw const SocketException('offline');
}
