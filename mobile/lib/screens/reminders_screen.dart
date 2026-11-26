import 'dart:io';

import 'package:flutter/material.dart';
import 'package:open_filex/open_filex.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';

import '../models/types.dart';
import '../services/fcm_service.dart';
import '../services/notification_service.dart';
import '../services/store.dart';
import '../utils/doc_utils.dart';
import '../widgets/doc_card.dart';
import '../widgets/sticky_header.dart';

enum _RemFilter { semua, kadaluarsa, mendatang }

class RemindersScreen extends StatefulWidget {
  final BerkasStore store;
  final ValueChanged<BerkasDocument> onOpenDoc;

  const RemindersScreen({
    super.key,
    required this.store,
    required this.onOpenDoc,
  });

  @override
  State<RemindersScreen> createState() => _RemindersScreenState();
}

class _RemindersScreenState extends State<RemindersScreen> {
  _RemFilter _filter = _RemFilter.semua;
  String _savedNote = '';
  bool _notifEnabled = true;

  @override
  void initState() {
    super.initState();
    _checkNotifStatus();
  }

  Future<void> _checkNotifStatus() async {
    final ok = await NotificationService.instance.areNotificationsEnabled();
    if (mounted) setState(() => _notifEnabled = ok);
  }

  void _showNote(String text) {
    setState(() => _savedNote = text);
    Future.delayed(const Duration(seconds: 3), () {
      if (mounted && _savedNote == text) setState(() => _savedNote = '');
    });
  }

  Future<void> _enableNotification() async {
    final granted = await NotificationService.instance.requestPermission();
    setState(() => _notifEnabled = granted);
    if (granted) {
      final uid = widget.store.user?.id;
      if (uid != null) {
        await FcmService.instance.syncTokenForUser(uid);
      }
      await NotificationService.instance.showNow(
        id: 1002,
        title: '🔔 Notifikasi BerkasKu Aktif!',
        body: 'Anda akan menerima pengingat saat dokumen mendekati tanggal habis.',
      );
      _showNote('Notifikasi perangkat berhasil diaktifkan!');
    } else {
      _showNote('Izin notifikasi ditolak. Aktifkan di Pengaturan HP Anda.');
    }
  }

  Future<void> _testNotification(List<BerkasDocument> sorted) async {
    if (!_notifEnabled) {
      await _enableNotification();
      return;
    }
    final due = sorted
        .where((d) => isDocDueForReminder(d, widget.store.settings.reminderDays))
        .toList();
    final sample = due.firstOrNull ?? sorted.firstOrNull;
    final body = sample != null
        ? '${docDisplayName(sample)} (${widget.store.memberName(sample.ownerId)}) — ${statusLabel(sample)}'
        : 'Notifikasi BerkasKu berfungsi dengan baik di perangkat ini.';
    await NotificationService.instance.showNow(
      id: 1003,
      title: '⏰ Tes Pengingat BerkasKu',
      body: body,
    );
    _showNote('Notifikasi percobaan dikirim ke perangkat Anda.');
  }

  Future<void> _exportAllCalendar(List<BerkasDocument> sorted) async {
    if (sorted.isEmpty) {
      _showNote('Belum ada dokumen dengan tanggal habis untuk dimasukkan ke kalender.');
      return;
    }
    try {
      final ics = buildIcsForDocs(
        sorted,
        widget.store.memberName,
        widget.store.settings.reminderDays,
      );
      final dir = await getTemporaryDirectory();
      final file = File('${dir.path}/jadwal-pengingat-berkasku.ics');
      await file.writeAsString(ics);
      final res = await OpenFilex.open(file.path, type: 'text/calendar');
      if (res.type != ResultType.done) {
        await SharePlus.instance.share(
          ShareParams(files: [XFile(file.path, mimeType: 'text/calendar')]),
        );
      }
      _showNote('File Kalender (.ics) siap dipasang di aplikasi Kalender HP.');
    } catch (e) {
      _showNote('Gagal membuat file kalender: $e');
    }
  }

  Future<void> _selectReminderSlot(String time) async {
    await widget.store.updateSettings(reminderTime: time);
    _showNote('Jam pengingat diubah ke $time WIB.');
  }

  @override
  Widget build(BuildContext context) {
    final sorted = widget.store.documents
        .where((d) => !d.lifetime && d.expiresAt.isNotEmpty)
        .toList()
      ..sort((a, b) => a.expiresAt.compareTo(b.expiresAt));

    final expiredCount = sorted.where((d) => docStatus(d) == DocStatus.expired).length;
    final filtered = sorted.where((d) {
      if (_filter == _RemFilter.kadaluarsa) return docStatus(d) == DocStatus.expired;
      if (_filter == _RemFilter.mendatang) return docStatus(d) != DocStatus.expired;
      return true;
    }).toList();

    final settings = widget.store.settings;

    return Column(
      children: [
        StickyHeader(
          title: 'Pengingat',
          subtitle: expiredCount > 0
              ? '$expiredCount dokumen sudah kadaluarsa'
              : 'Diingatkan sebelum dokumen habis',
          action: Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
              color: expiredCount > 0 ? const Color(0xFFFEE2E2) : const Color(0xFFD1FAE5),
              borderRadius: BorderRadius.circular(999),
            ),
            child: Text(
              expiredCount > 0 ? '$expiredCount kadaluarsa' : 'Aman',
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w700,
                color: expiredCount > 0 ? const Color(0xFFB91C1C) : const Color(0xFF047857),
              ),
            ),
          ),
        ),
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 110),
            children: [
              Row(
          children: [
            _filterBtn('Semua', _RemFilter.semua),
            const SizedBox(width: 8),
            _filterBtn('Kadaluarsa ($expiredCount)', _RemFilter.kadaluarsa),
            const SizedBox(width: 8),
            _filterBtn('Mendatang', _RemFilter.mendatang),
          ],
        ),
        const SizedBox(height: 14),

        if (filtered.isEmpty)
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: const Color(0xFFCBD5E1)),
            ),
            child: const Column(
              children: [
                Text(
                  'Belum ada pengingat',
                  style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800),
                ),
                SizedBox(height: 4),
                Text(
                  'Tambah dokumen dengan tanggal habis, dan pengingat akan muncul di sini.',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                ),
              ],
            ),
          )
        else
          ...filtered.map(
            (d) => Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: DocCard(
                doc: d,
                store: widget.store,
                onTap: () => widget.onOpenDoc(d),
              ),
            ),
          ),

        const SizedBox(height: 18),
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: const Color(0xFFE2E8F0)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  const Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Pengingat otomatis',
                          style: TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w800,
                            color: Color(0xFF0F172A),
                          ),
                        ),
                        Text(
                          'Muncul sebelum dokumen habis, sesuai jadwal di bawah.',
                          style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                        ),
                      ],
                    ),
                  ),
                  Switch(
                    value: settings.autoReminder,
                    activeTrackColor: const Color(0xFF10B981),
                    onChanged: (v) => widget.store.updateSettings(autoReminder: v),
                  ),
                ],
              ),
              const SizedBox(height: 12),

              const Text(
                'Jam pengingat (WIB)',
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  color: Color(0xFF475569),
                ),
              ),
              const SizedBox(height: 6),
              Row(
                children: [
                  _timeSlotBtn('🌅 Pagi', '07:00', settings.reminderTime == '07:00'),
                  const SizedBox(width: 8),
                  _timeSlotBtn('☀️ Siang', '12:00', settings.reminderTime == '12:00'),
                  const SizedBox(width: 8),
                  _timeSlotBtn('🌙 Malam', '19:00', settings.reminderTime == '19:00'),
                ],
              ),
              const SizedBox(height: 14),

              const Text(
                'Ingatkan saya pada:',
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  color: Color(0xFF475569),
                ),
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: kDefaultReminderDays.map((day) {
                  final active = settings.reminderDays.contains(day);
                  return ChoiceChip(
                    label: Text(day == 0 ? 'Hari H' : 'H-$day'),
                    selected: active,
                    showCheckmark: false,
                    selectedColor: const Color(0xFF2563EB),
                    backgroundColor: Colors.white,
                    labelStyle: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: active ? Colors.white : const Color(0xFF475569),
                    ),
                    shape: const StadiumBorder(),
                    side: BorderSide(
                      color: active ? const Color(0xFF2563EB) : const Color(0xFFCBD5E1),
                    ),
                    onSelected: (_) {
                      final next = active
                          ? settings.reminderDays.where((x) => x != day).toList()
                          : ([...settings.reminderDays, day]..sort((a, b) => b - a));
                      widget.store.updateSettings(reminderDays: next);
                      _showNote('Jadwal pengingat disimpan.');
                    },
                  );
                }).toList(),
              ),

              if (_savedNote.isNotEmpty) ...[
                const SizedBox(height: 12),
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: const Color(0xFFECFDF5),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    '✓ $_savedNote',
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: Color(0xFF047857),
                    ),
                  ),
                ),
              ],

              const Divider(height: 28),
              Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Notifikasi Layar HP',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w800,
                            color: Color(0xFF1E293B),
                          ),
                        ),
                        Text(
                          _notifEnabled
                              ? (FcmService.instance.isAvailable
                                  ? '● Aktif — Push Server (FCM) & Notifikasi Lokal terhubung'
                                  : '● Aktif — Notifikasi lokal & terjadwal siap di Android')
                              : '⚠️ Izin notifikasi belum aktif di HP ini',
                          style: const TextStyle(fontSize: 11, color: Color(0xFF64748B)),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                  if (_notifEnabled)
                    OutlinedButton(
                      onPressed: () => _testNotification(sorted),
                      style: OutlinedButton.styleFrom(
                        backgroundColor: const Color(0xFFEFF6FF),
                        side: const BorderSide(color: Color(0xFFBFDBFE)),
                        foregroundColor: const Color(0xFF1D4ED8),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                      child: const Text(
                        '🔔 Tes Notif',
                        style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                      ),
                    )
                  else
                    FilledButton(
                      onPressed: _enableNotification,
                      style: FilledButton.styleFrom(
                        backgroundColor: const Color(0xFF2563EB),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                      child: const Text(
                        '🔔 Aktifkan',
                        style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                      ),
                    ),
                ],
              ),

              if (sorted.isNotEmpty) ...[
                const SizedBox(height: 12),
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF8FAFC),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(
                        '📅 Alarm Kalender HP (${sorted.length} dokumen)',
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w800,
                          color: Color(0xFF1E293B),
                        ),
                      ),
                      const SizedBox(height: 3),
                      const Text(
                        'Simpan seluruh jadwal habis masa berlaku dokumen ke Kalender HP / Google Calendar supaya alarm HP tetap berbunyi setiap saat.',
                        style: TextStyle(fontSize: 11, color: Color(0xFF64748B)),
                      ),
                      const SizedBox(height: 8),
                      OutlinedButton(
                        onPressed: () => _exportAllCalendar(sorted),
                        style: OutlinedButton.styleFrom(
                          backgroundColor: Colors.white,
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                        ),
                        child: const Text(
                          '📅 Pasang Semua Pengingat ke Kalender HP (.ics)',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            color: Color(0xFF334155),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ],
          ),
        ),
      ],
    ),
        ),
      ],
    );
  }

  Widget _timeSlotBtn(String label, String time, bool active) {
    return Expanded(
      child: GestureDetector(
        onTap: () => _selectReminderSlot(time),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 9, horizontal: 6),
          decoration: BoxDecoration(
            color: active ? const Color(0xFF2563EB) : Colors.white,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(
              color: active ? const Color(0xFF2563EB) : const Color(0xFFCBD5E1),
            ),
          ),
          child: Column(
            children: [
              Text(
                label,
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  color: active ? Colors.white : const Color(0xFF334155),
                ),
              ),
              Text(
                time,
                style: TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w600,
                  color: active ? const Color(0xFFDBEAFE) : const Color(0xFF64748B),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _filterBtn(String label, _RemFilter value) {
    final active = _filter == value;
    return Expanded(
      child: GestureDetector(
        onTap: () => setState(() => _filter = value),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 11, horizontal: 6),
          decoration: BoxDecoration(
            color: active ? const Color(0xFF2563EB) : Colors.white,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(
              color: active ? const Color(0xFF2563EB) : const Color(0xFFCBD5E1),
            ),
          ),
          child: Text(
            label,
            textAlign: TextAlign.center,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w700,
              color: active ? Colors.white : const Color(0xFF475569),
            ),
          ),
        ),
      ),
    );
  }
}
