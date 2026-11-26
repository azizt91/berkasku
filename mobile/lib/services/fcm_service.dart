import 'dart:async';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'notification_service.dart';

@pragma('vm:entry-point')
Future<void> firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  try {
    await Firebase.initializeApp();
  } catch (_) {}
}

class FcmService {
  FcmService._();
  static final FcmService instance = FcmService._();

  bool _initialized = false;
  bool isAvailable = false;
  String? currentToken;
  StreamSubscription<String>? _tokenRefreshSub;
  StreamSubscription<RemoteMessage>? _foregroundSub;

  Future<void> init() async {
    if (_initialized) return;
    _initialized = true;
    try {
      await Firebase.initializeApp();
      isAvailable = true;

      FirebaseMessaging.onBackgroundMessage(firebaseMessagingBackgroundHandler);
      await FirebaseMessaging.instance.requestPermission(
        alert: true,
        badge: true,
        sound: true,
      );

      _foregroundSub = FirebaseMessaging.onMessage.listen((RemoteMessage msg) {
        final title = msg.notification?.title ?? '⏰ Pengingat BerkasKu';
        final body = msg.notification?.body ?? '';
        if (body.isNotEmpty) {
          NotificationService.instance.showNow(
            id: DateTime.now().millisecondsSinceEpoch ~/ 1000,
            title: title,
            body: body,
          );
        }
      });

      // ignore: deprecated_member_use
      currentToken = await FirebaseMessaging.instance.getToken();
      // ignore: deprecated_member_use
      _tokenRefreshSub = FirebaseMessaging.instance.onTokenRefresh.listen((newToken) {
        currentToken = newToken;
        final user = Supabase.instance.client.auth.currentUser;
        if (user != null) {
          unawaited(syncTokenForUser(user.id));
        }
      });
    } catch (e) {
      isAvailable = false;
      debugPrint('FCM tidak aktif di build ini: $e');
    }
  }

  Future<void> syncTokenForUser(String userId) async {
    if (!isAvailable) return;
    try {
      // ignore: deprecated_member_use
      currentToken ??= await FirebaseMessaging.instance.getToken();
      final token = currentToken;
      if (token == null || token.isEmpty) return;

      await Supabase.instance.client.from('device_tokens').upsert(
        {
          'user_id': userId,
          'fcm_token': token,
          'platform': 'android',
          'updated_at': DateTime.now().toUtc().toIso8601String(),
        },
        onConflict: 'user_id,fcm_token',
      );
    } catch (e) {
      debugPrint('Gagal menyimpan FCM token ke Supabase: $e');
    }
  }

  Future<void> removeTokenForUser(String userId) async {
    if (!isAvailable || currentToken == null) return;
    try {
      await Supabase.instance.client
          .from('device_tokens')
          .delete()
          .eq('user_id', userId)
          .eq('fcm_token', currentToken!);
    } catch (_) {}
  }

  void dispose() {
    _tokenRefreshSub?.cancel();
    _foregroundSub?.cancel();
  }
}
