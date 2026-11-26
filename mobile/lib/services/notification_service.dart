import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:timezone/data/latest.dart' as tz;
import 'package:timezone/timezone.dart' as tz;

import '../models/types.dart';
import '../utils/doc_utils.dart';

class NotificationService {
  NotificationService._();
  static final NotificationService instance = NotificationService._();

  final FlutterLocalNotificationsPlugin _plugin = FlutterLocalNotificationsPlugin();
  bool _initialized = false;

  static const _channelId = 'berkasku_reminders';
  static const _channelName = 'Pengingat BerkasKu';
  static const _channelDesc = 'Pengingat masa berlaku dokumen keluarga';

  Future<void> init() async {
    if (_initialized) return;
    tz.initializeTimeZones();
    try {
      tz.setLocalLocation(tz.getLocation('Asia/Jakarta'));
    } catch (_) {
      // Fallback ke UTC bila zona waktu tidak ditemukan
    }

    const androidInit = AndroidInitializationSettings('@mipmap/ic_launcher');
    const settings = InitializationSettings(android: androidInit);
    await _plugin.initialize(settings: settings);

    final androidPlugin = _plugin.resolvePlatformSpecificImplementation<
        AndroidFlutterLocalNotificationsPlugin>();
    await androidPlugin?.createNotificationChannel(
      const AndroidNotificationChannel(
        _channelId,
        _channelName,
        description: _channelDesc,
        importance: Importance.high,
      ),
    );
    _initialized = true;
  }

  Future<bool> areNotificationsEnabled() async {
    await init();
    final androidPlugin = _plugin.resolvePlatformSpecificImplementation<
        AndroidFlutterLocalNotificationsPlugin>();
    return (await androidPlugin?.areNotificationsEnabled()) ?? true;
  }

  Future<bool> requestPermission() async {
    await init();
    final androidPlugin = _plugin.resolvePlatformSpecificImplementation<
        AndroidFlutterLocalNotificationsPlugin>();
    final granted = await androidPlugin?.requestNotificationsPermission();
    return granted ?? true;
  }

  NotificationDetails _details() {
    return const NotificationDetails(
      android: AndroidNotificationDetails(
        _channelId,
        _channelName,
        channelDescription: _channelDesc,
        importance: Importance.high,
        priority: Priority.high,
        icon: '@mipmap/ic_launcher',
      ),
    );
  }

  Future<void> showNow({
    required int id,
    required String title,
    required String body,
  }) async {
    await init();
    await _plugin.show(
      id: id,
      title: title,
      body: body,
      notificationDetails: _details(),
    );
  }

  /// Jadwalkan notifikasi lokal Android untuk setiap dokumen sesuai H- pilihan pengguna,
  /// dan tampilkan notifikasi harian jika ada dokumen yang jatuh tempo hari ini.
  Future<void> syncReminders({
    required String userId,
    required List<BerkasDocument> documents,
    required List<Member> members,
    required AppSettings settings,
  }) async {
    await init();
    try {
      await _plugin.cancelAll();
    } catch (e) {
      debugPrint('Gagal membatalkan jadwal notifikasi lama: $e');
    }

    if (!settings.autoReminder) return;

    final enabled = await areNotificationsEnabled();
    if (!enabled) return;

    final timeParts = (settings.reminderTime.isNotEmpty ? settings.reminderTime : '07:00')
        .split(':');
    final hour = int.tryParse(timeParts[0]) ?? 7;
    final minute = timeParts.length > 1 ? (int.tryParse(timeParts[1]) ?? 0) : 0;

    // 1. Cek notifikasi harian saat aplikasi aktif
    final dueDocs = documents
        .where((d) => isDocDueForReminder(d, settings.reminderDays))
        .toList();
    if (dueDocs.isNotEmpty) {
      final now = DateTime.now();
      final currentMinutes = now.hour * 60 + now.minute;
      final targetMinutes = hour * 60 + minute;
      if (currentMinutes >= targetMinutes) {
        final prefs = await SharedPreferences.getInstance();
        final todayKey = 'berkasku:notified:$userId:${toIsoDate(now)}';
        if (!(prefs.getBool(todayKey) ?? false)) {
          final first = dueDocs.first;
          final owner = members
              .where((m) => m.id == first.ownerId)
              .map((m) => m.name)
              .firstOrNull ??
              '—';
          final firstTitle = '${docDisplayName(first)} ($owner)';
          final body = dueDocs.length == 1
              ? '$firstTitle — ${statusLabel(first)}. Segera cek dan perpanjang.'
              : '$firstTitle (${statusLabel(first)}) dan ${dueDocs.length - 1} dokumen lainnya perlu perhatian Anda.';
          await showNow(
            id: 1001,
            title: '⏰ Pengingat BerkasKu',
            body: body,
          );
          await prefs.setBool(todayKey, true);
        }
      }
    }

    // 2. Jadwalkan notifikasi masa depan ke sistem Android (maks. 40 jadwal terdekat)
    final nowTz = tz.TZDateTime.now(tz.local);
    int schedId = 2000;
    for (final doc in documents) {
      if (doc.lifetime || doc.expiresAt.isEmpty) continue;
      final expDate = parseIsoDate(doc.expiresAt);
      if (expDate == null) continue;
      final owner = members
          .where((m) => m.id == doc.ownerId)
          .map((m) => m.name)
          .firstOrNull ??
          '—';
      final title = docDisplayName(doc);

      for (final day in settings.reminderDays) {
        if (schedId >= 2040) break;
        final triggerDay = expDate.subtract(Duration(days: day));
        final scheduled = tz.TZDateTime(
          tz.local,
          triggerDay.year,
          triggerDay.month,
          triggerDay.day,
          hour,
          minute,
        );
        if (!scheduled.isAfter(nowTz)) continue;

        final whenText = day == 0 ? 'hari ini' : '$day hari lagi';
        try {
          await _plugin.zonedSchedule(
            id: schedId++,
            scheduledDate: scheduled,
            notificationDetails: _details(),
            androidScheduleMode: AndroidScheduleMode.inexactAllowWhileIdle,
            title: '⏰ Pengingat $title',
            body: '$title ($owner) akan habis $whenText (${formatDate(doc.expiresAt)}).',
          );
        } catch (e) {
          debugPrint('Gagal menjadwalkan notifikasi $title: $e');
        }
      }
    }
  }
}
