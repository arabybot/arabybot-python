// the real screen against the real server.js (port 3001) and the stand-in of ArabyBot's codes API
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

Future<void> tap(WidgetTester t, String text) async {
  await t.runAsync(() async => t.tap(find.text(text)));
  await settle(t);
}

void main() {
  setUpAll(() async {
    HttpOverrides.global = null;
    final font = File('test/zain.ttf').readAsBytesSync();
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
    await settle(t, 900);
    await settle(t, 900);
    expect(find.textContaining('201001234567'), findsOneWidget);
    expect(await const FlutterSecureStorage().read(key: 'token'), hasLength(43));

    await t.pumpWidget(const SizedBox());
    await t.pumpWidget(const MyApp());
    await settle(t, 900);
    expect(find.textContaining('201001234567'), findsOneWidget, reason: 'still signed in after the app is opened again');
    await expectLater(find.byType(MyApp), matchesGoldenFile('in.png'));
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
    await t.pump(const Duration(seconds: 61));
    for (var i = 0; i < 61; i++) {
      await t.pump(const Duration(seconds: 1));
    }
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
