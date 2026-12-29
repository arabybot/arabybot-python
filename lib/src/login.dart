import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

import 'backend.dart';
import 'strings.dart';

/// A login by phone number with a code on WhatsApp.
///
/// It takes its colours and shapes from your theme, and its language and
/// direction from the app around it. Put it in a page of your own:
///
/// ```dart
/// Scaffold(
///   body: SafeArea(
///     child: WhatsAppOtpLogin(
///       backend: OtpBackend.http(Uri.parse('https://example.com/api/login')),
///       onSignedIn: (session) => keep(session.token),
///     ),
///   ),
/// )
/// ```
class WhatsAppOtpLogin extends StatefulWidget {
  /// Creates the login.
  const WhatsAppOtpLogin({
    super.key,
    required this.backend,
    required this.onSignedIn,
    this.strings,
    this.codeLength = 6,
    this.newCodeAfter = const Duration(seconds: 60),
    this.padding = const EdgeInsets.all(24),
  });

  /// How your server is asked.
  final OtpBackend backend;

  /// Called once with the session of the person.
  final ValueChanged<OtpSession> onSignedIn;

  /// The words. By default Arabic in an Arabic app and English in any other.
  final OtpStrings? strings;

  /// A pasted code of this length is sent at once.
  final int codeLength;

  /// How long the button for a new code rests.
  final Duration newCodeAfter;

  /// The space around the login.
  final EdgeInsetsGeometry padding;

  @override
  State<WhatsAppOtpLogin> createState() => _WhatsAppOtpLoginState();
}

class _WhatsAppOtpLoginState extends State<WhatsAppOtpLogin> {
  final _phone = TextEditingController();
  final _code = TextEditingController();
  OtpRequest? _request;
  String? _error;
  bool _busy = false;
  int _wait = 0;
  Timer? _timer;

  OtpStrings get _words =>
      widget.strings ??
      (Localizations.localeOf(context).languageCode == 'ar' ||
              Directionality.of(context) == TextDirection.rtl
          ? OtpStrings.arabic
          : OtpStrings.english);

  @override
  void dispose() {
    _timer?.cancel();
    _phone.dispose();
    _code.dispose();
    super.dispose();
  }

  Future<T?> _ask<T>(Future<T> Function() question) async {
    if (_busy) return null;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      return await question();
    } on OtpRefused catch (refused) {
      if (!mounted) return null;
      _error = refused.message ?? _words.refusals[refused.reason];
      if (refused.reason == OtpReason.wait && refused.retryAfter != null) {
        _rest(refused.retryAfter!);
      }
    } catch (fault, stack) {
      // A mistake in the app or on the server: the person reads that it does
      // not work, and you find it where Flutter's errors go.
      FlutterError.reportError(
        FlutterErrorDetails(
          exception: fault,
          stack: stack,
          library: 'whatsapp_otp_login',
        ),
      );
      if (mounted) _error = _words.refusals[OtpReason.unavailable];
    } finally {
      if (mounted) setState(() => _busy = false);
    }
    return null;
  }

  void _rest(Duration time) {
    _timer?.cancel();
    _wait = time.inSeconds;
    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      setState(() => _wait--);
      if (_wait <= 0) timer.cancel();
    });
  }

  Future<void> _send() async {
    if (_phone.text.trim().isEmpty) return;
    final request = await _ask(
      () => widget.backend.send(_phone.text.trim(), _words.language),
    );
    if (request == null || !mounted) return;
    setState(() {
      _request = request;
      _code.clear();
      _rest(widget.newCodeAfter);
    });
  }

  Future<void> _check() async {
    final request = _request;
    if (request == null || _code.text.trim().isEmpty) return;
    final session = await _ask(
      () => widget.backend.check(request.id, _latin(_code.text)),
    );
    if (session != null && mounted) widget.onSignedIn(session);
  }

  /// The message has a button that copies the code: one tap here brings it back.
  Future<void> _paste() async {
    final copied = await Clipboard.getData(Clipboard.kTextPlain);
    final digits = _latin(copied?.text ?? '');
    if (digits.isEmpty || !mounted) return;
    _code.text = digits;
    if (digits.length == widget.codeLength) await _check();
  }

  /// Arabic keyboards type ٤٨٢٩١٣, and people copy "482 913".
  static String _latin(String text) => String.fromCharCodes(
    text.runes
        .map(
          (rune) =>
              (rune >= 0x660 && rune <= 0x669) ||
                  (rune >= 0x6f0 && rune <= 0x6f9)
              ? 0x30 + (rune & 15)
              : rune,
        )
        .where((rune) => rune >= 0x30 && rune <= 0x39),
  );

  @override
  Widget build(BuildContext context) {
    final words = _words;
    final request = _request;
    final asking = request == null;
    final theme = Theme.of(context).textTheme;
    return SingleChildScrollView(
      padding: widget.padding,
      child: AutofillGroup(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          spacing: 16,
          children: [
            Text(
              asking ? words.phoneTitle : words.codeTitle,
              style: theme.titleLarge,
            ),
            if (!asking) Text(words.sentTo(request.phone ?? _phone.text)),
            TextField(
              key: ValueKey(asking),
              controller: asking ? _phone : _code,
              autofocus: true,
              autofillHints: [
                asking
                    ? AutofillHints.telephoneNumber
                    : AutofillHints.oneTimeCode,
              ],
              // Not FilteringTextInputFormatter.digitsOnly: it refuses Arabic
              // digits.
              keyboardType: asking ? TextInputType.phone : TextInputType.number,
              textInputAction: asking
                  ? TextInputAction.send
                  : TextInputAction.done,
              textDirection: TextDirection.ltr,
              decoration: InputDecoration(
                border: const OutlineInputBorder(),
                labelText: asking ? words.phoneLabel : words.codeLabel,
                errorText: _error,
                errorMaxLines: 3,
                suffixIcon: asking
                    ? null
                    : IconButton(
                        onPressed: _busy ? null : _paste,
                        tooltip: words.paste,
                        icon: const Icon(Icons.content_paste),
                      ),
              ),
              onSubmitted: (_) => asking ? _send() : _check(),
            ),
            FilledButton(
              onPressed: _busy ? null : (asking ? _send : _check),
              child: Text(asking ? words.send : words.enter),
            ),
            if (!asking) ...[
              TextButton(
                onPressed: _busy || _wait > 0 ? null : _send,
                child: Text(_wait > 0 ? words.againIn(_wait) : words.again),
              ),
              TextButton(
                onPressed: _busy
                    ? null
                    : () => setState(() {
                        _request = null;
                        _error = null;
                      }),
                child: Text(words.change),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
