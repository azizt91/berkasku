import '../models/types.dart';

enum DocStatus { lifetime, expired, urgent, soon, ok }

const _shortMonths = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

DateTime startOfToday() {
  final now = DateTime.now();
  return DateTime(now.year, now.month, now.day);
}

DateTime? parseIsoDate(String? iso) {
  if (iso == null || iso.trim().isEmpty) return null;
  final parts = iso.split('-');
  if (parts.length != 3) return null;
  final y = int.tryParse(parts[0]);
  final m = int.tryParse(parts[1]);
  final d = int.tryParse(parts[2]);
  if (y == null || m == null || d == null) return null;
  return DateTime(y, m, d);
}

String toIsoDate(DateTime dt) {
  final y = dt.year.toString().padLeft(4, '0');
  final m = dt.month.toString().padLeft(2, '0');
  final d = dt.day.toString().padLeft(2, '0');
  return '$y-$m-$d';
}

int? daysUntil(String? expiresAt) {
  final target = parseIsoDate(expiresAt);
  if (target == null) return null;
  return target.difference(startOfToday()).inDays;
}

DocStatus docStatus(BerkasDocument doc) {
  if (doc.lifetime || doc.expiresAt.isEmpty) return DocStatus.lifetime;
  final d = daysUntil(doc.expiresAt);
  if (d == null) return DocStatus.lifetime;
  if (d < 0) return DocStatus.expired;
  if (d <= 30) return DocStatus.urgent;
  if (d <= 90) return DocStatus.soon;
  return DocStatus.ok;
}

String statusLabel(BerkasDocument doc) {
  final s = docStatus(doc);
  if (s == DocStatus.lifetime) return 'Berlaku seumur hidup';
  final d = daysUntil(doc.expiresAt);
  if (d == null) return 'Tanpa tanggal habis';
  if (d < 0) return 'Kadaluarsa ${d.abs()} hari lalu';
  if (d == 0) return 'Habis hari ini';
  if (d == 1) return 'Habis besok';
  return 'Habis $d hari lagi';
}

String countdownText(BerkasDocument doc) {
  final s = docStatus(doc);
  if (s == DocStatus.lifetime) return '—';
  final d = daysUntil(doc.expiresAt);
  if (d == null) return '—';
  if (d < 0) return '${d.abs()} hari lalu';
  if (d == 0) return 'Hari ini';
  if (d < 365) return '$d hari';
  final years = d ~/ 365;
  final rest = d % 365;
  final months = rest ~/ 30;
  if (months <= 0) return '$years tahun';
  return '$years thn $months bln';
}

String formatDate(String? iso) {
  if (iso == null || iso.isEmpty) return '—';
  final d = parseIsoDate(iso);
  if (d == null) return iso;
  return '${d.day} ${_shortMonths[d.month - 1]} ${d.year}';
}

String maskNumber(String? value) {
  if (value == null || value.trim().isEmpty) return '—';
  final v = value.replaceAll(RegExp(r'\s+'), '');
  if (v.length <= 8) {
    final tail = v.length >= 2 ? v.substring(v.length - 2) : v;
    return '•••• $tail';
  }
  return '${v.substring(0, 4)} •••• ${v.substring(v.length - 4)}';
}

bool isPdfUrl(String? url) {
  if (url == null || url.isEmpty) return false;
  if (url.startsWith('data:application/pdf')) return true;
  final clean = url.split('?').first.split('#').first.toLowerCase();
  return clean.endsWith('.pdf');
}

String sanitizeFileName(String text) {
  final cleaned = text
      .trim()
      .toLowerCase()
      .replaceAll(RegExp(r'[^a-z0-9]+'), '-')
      .replaceAll(RegExp(r'^-+|-+$'), '');
  return cleaned.isNotEmpty ? cleaned : 'berkas';
}

bool isDocDueForReminder(BerkasDocument doc, List<int> reminderDays) {
  if (doc.lifetime || doc.expiresAt.isEmpty) return false;
  final d = daysUntil(doc.expiresAt);
  if (d == null) return false;
  if (d < 0) return true;
  final maxTrigger = reminderDays.isNotEmpty
      ? reminderDays.reduce((a, b) => a > b ? a : b)
      : 30;
  return reminderDays.contains(d) || d <= (maxTrigger < 7 ? maxTrigger : 7);
}

String googleCalendarUrlForDoc(BerkasDocument doc, String ownerName) {
  if (doc.expiresAt.isEmpty || doc.lifetime) return '';
  final dateCompact = doc.expiresAt.replaceAll('-', '');
  final title = Uri.encodeComponent('Masa Berlaku Habis: ${docDisplayName(doc)} ($ownerName)');
  final detailsText = [
    'Pengingat BerkasKu: Dokumen ${docDisplayName(doc)} milik $ownerName habis masa berlakunya pada ${formatDate(doc.expiresAt)}.',
    if (doc.location.isNotEmpty) 'Lokasi fisik: ${doc.location}',
    if (doc.notes.isNotEmpty) 'Catatan: ${doc.notes}',
  ].join('\n');
  final details = Uri.encodeComponent(detailsText);
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=$title&dates=$dateCompact/$dateCompact&details=$details';
}

String buildIcsForDocs(
  List<BerkasDocument> docs,
  String Function(String ownerId) getOwnerName, [
  List<int> reminderDays = const [30, 7, 1, 0],
]) {
  final validDocs = docs.where((d) => !d.lifetime && d.expiresAt.isNotEmpty).toList();
  final nowIso = DateTime.now().toUtc().toIso8601String();
  final stamp = '${nowIso.replaceAll(RegExp(r'[-:]'), '').split('.').first}Z';

  final events = validDocs.map((doc) {
    final dateCompact = doc.expiresAt.replaceAll('-', '');
    final owner = getOwnerName(doc.ownerId);
    final title = 'Perpanjang ${docDisplayName(doc)} ($owner)';
    final desc = [
      'Dokumen ${docDisplayName(doc)} milik $owner habis pada ${formatDate(doc.expiresAt)}.',
      if (doc.location.isNotEmpty) 'Lokasi fisik: ${doc.location}',
      if (doc.notes.isNotEmpty) 'Catatan: ${doc.notes}',
    ].join('\\n');

    final alarms = reminderDays.map((day) {
      final trigger = day == 0 ? 'PT7H' : '-P${day}DT17H';
      final label = day == 0 ? 'hari ini' : '$day hari lagi';
      return [
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        'DESCRIPTION:Pengingat BerkasKu: $title habis $label',
        'TRIGGER:$trigger',
        'END:VALARM',
      ].join('\r\n');
    });

    return [
      'BEGIN:VEVENT',
      'UID:berkasku-${doc.id}@berkasku.app',
      'DTSTAMP:$stamp',
      'DTSTART;VALUE=DATE:$dateCompact',
      'DTEND;VALUE=DATE:$dateCompact',
      'SUMMARY:$title',
      'DESCRIPTION:$desc',
      ...alarms,
      'END:VEVENT',
    ].join('\r\n');
  });

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BerkasKu//Pengingat Dokumen Keluarga//ID',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');
}
