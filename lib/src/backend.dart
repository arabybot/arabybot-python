import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

/// A code that is on its way to a person.
class OtpRequest {
  /// Creates the answer of [OtpBackend.send].
  const OtpRequest(this.id, {this.phone});

  /// What your server needs to know which code is meant.
  final String id;

  /// The number as your server read it, such as +201001234567. It is shown
  /// above the field for the code, so that a person sees a typing mistake.
  final String? phone;
}

/// A person who has signed in.
class OtpSession {
  /// Creates the answer of [OtpBackend.check].
  const OtpSession(this.token, {this.user});

  /// The token that goes with every later request to your server. Keep it in
  /// the phone's secure storage.
  final String token;

  /// What your server said about the person, if anything.
  final Map<String, dynamic>? user;
}

/// Why a code was not sent or not accepted.
enum OtpReason {
  /// The number is not one that your server sends codes to.
  phone,

  /// The code is wrong.
  wrong,

  /// The code is too old, or was used before.
  expired,

  /// There were too many wrong tries.
  tooMany,

  /// It is too early for another code.
  wait,

  /// There is no connection to your server.
  offline,

  /// Anything else.
  unavailable,
}

/// Thrown by an [OtpBackend] when a code was not sent or not accepted.
class OtpRefused implements Exception {
  /// Creates a refusal.
  const OtpRefused(this.reason, {this.message, this.retryAfter});

  /// What happened.
  final OtpReason reason;

  /// A sentence for the person. Without it, the widget has one for each reason.
  final String? message;

  /// How long to wait before the next code, for [OtpReason.wait].
  final Duration? retryAfter;

  @override
  String toString() => 'OtpRefused(${reason.name}, $message)';
}

/// The two questions that the login asks your server.
///
/// The keys of the service that sends the codes belong on that server. Whatever
/// is packed inside an app can be taken out of it.
abstract class OtpBackend {
  /// Allows subclasses to be constant.
  const OtpBackend();

  /// Any server, function or package, given as two functions.
  const factory OtpBackend.from({
    required Future<OtpRequest> Function(String phone, String language) send,
    required Future<OtpSession> Function(String id, String code) check,
  }) = _Functions;

  /// A server with the addresses `…/send` and `…/check`, as the Laravel package
  /// `arabybot/laravel-whatsapp-otp` makes them:
  ///
  /// ```dart
  /// OtpBackend.http(Uri.parse('https://example.com/api/login'))
  /// ```
  factory OtpBackend.http(Uri url, {http.Client? client, String device}) =
      HttpOtpBackend;

  /// Sends a code to [phone], which is what the person typed. The message is
  /// written in [language], `ar` or `en`.
  Future<OtpRequest> send(String phone, String language);

  /// Checks the [code] of the request [id].
  Future<OtpSession> check(String id, String code);
}

class _Functions extends OtpBackend {
  const _Functions({
    required Future<OtpRequest> Function(String phone, String language) send,
    required Future<OtpSession> Function(String id, String code) check,
  }) : _send = send,
       _check = check;

  final Future<OtpRequest> Function(String phone, String language) _send;
  final Future<OtpSession> Function(String id, String code) _check;

  @override
  Future<OtpRequest> send(String phone, String language) =>
      _send(phone, language);

  @override
  Future<OtpSession> check(String id, String code) => _check(id, code);
}

/// Two JSON calls to your own server. See [OtpBackend.http].
///
/// | Call | Fields | Answer |
/// | --- | --- | --- |
/// | `POST …/send` | `phone`, `language` | `request_id`, `phone` |
/// | `POST …/check` | `request_id`, `code`, `device`, `language` | `token`, `user` |
///
/// A refusal has another status than 2xx, and may say `reason` (`wrong`,
/// `expired`, `too_many`, `wait`, `country`), `message` and `retry_after`.
class HttpOtpBackend extends OtpBackend {
  /// Creates a backend for the two addresses below [url].
  HttpOtpBackend(this.url, {http.Client? client, this.device = 'app'})
    : _client = client ?? http.Client();

  /// The address above `/send` and `/check`.
  final Uri url;

  /// The name of the token on the server, such as the model of the phone.
  final String device;

  final http.Client _client;
  String _language = 'en';

  @override
  Future<OtpRequest> send(String phone, String language) async {
    _language = language;
    final answer = await _post('send', {'phone': phone, 'language': language});
    return OtpRequest(
      '${answer['request_id']}',
      phone: answer['phone'] as String?,
    );
  }

  @override
  Future<OtpSession> check(String id, String code) async {
    final answer = await _post('check', {
      'request_id': id,
      'code': code,
      'device': device,
      'language': _language,
    });
    return OtpSession(
      '${answer['token']}',
      user: answer['user'] as Map<String, dynamic>?,
    );
  }

  Future<Map<String, dynamic>> _post(
    String path,
    Map<String, String> fields,
  ) async {
    final http.Response response;
    try {
      response = await _client
          .post(
            url.replace(pathSegments: [...url.pathSegments, path]),
            headers: const {
              'Accept': 'application/json',
              'Content-Type': 'application/json',
            },
            body: jsonEncode(fields),
          )
          .timeout(const Duration(seconds: 30));
    } on Exception {
      throw const OtpRefused(OtpReason.offline);
    }
    Object? answer;
    try {
      answer = jsonDecode(utf8.decode(response.bodyBytes));
    } on FormatException {
      answer = null;
    }
    final fine = response.statusCode >= 200 && response.statusCode < 300;
    if (answer is! Map<String, dynamic>) {
      throw const OtpRefused(OtpReason.unavailable);
    }
    if (fine) return answer;
    final seconds = answer['retry_after'];
    final message = answer['message'];
    final reason = switch (answer['reason']) {
      'wrong' => OtpReason.wrong,
      'expired' => OtpReason.expired,
      'too_many' => OtpReason.tooMany,
      'wait' => OtpReason.wait,
      // Laravel's own validation: this is not a phone number.
      null when response.statusCode == 422 && path == 'send' => OtpReason.phone,
      null when response.statusCode == 429 => OtpReason.wait,
      _ => OtpReason.unavailable,
    };
    throw OtpRefused(
      reason,
      // A reason of the server's own, such as "no_account", comes with its own
      // sentence. A fault of the server, such as a 500, is not for people.
      message:
          reason == OtpReason.unavailable &&
              answer['reason'] is String &&
              message is String
          ? message
          : null,
      retryAfter: seconds is int ? Duration(seconds: seconds) : null,
    );
  }
}
