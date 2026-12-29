import 'dart:io';
import 'package:supabase/supabase.dart';

Future<void> main() async {
  final supabase = SupabaseClient(Platform.environment['API_URL']!, Platform.environment['ANON_KEY']!);
  final phone = '966555555551';
  await supabase.functions.invoke('whatsapp-login', body: {'phone': phone});
  final answer = await supabase.functions.invoke('whatsapp-login', body: {'phone': phone, 'code': '482913'});
  await supabase.auth.verifyOTP(tokenHash: answer.data['token_hash'], type: OtpType.email);
  print(supabase.auth.currentUser?.phone == phone ? 'ok   dart signs in' : 'FAIL dart');
  exit(0);
}
