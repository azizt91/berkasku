import 'package:flutter/material.dart';

class DocCategory {
  final String id;
  final String label;
  final String hint;
  final Color color;
  final String emoji;

  const DocCategory({
    required this.id,
    required this.label,
    required this.hint,
    required this.color,
    required this.emoji,
  });
}

const List<DocCategory> kCategories = [
  DocCategory(
    id: 'Identitas',
    label: 'Identitas',
    hint: 'KTP, KK, SIM, Paspor',
    color: Color(0xFF2563EB),
    emoji: '🪪',
  ),
  DocCategory(
    id: 'Kendaraan',
    label: 'Kendaraan',
    hint: 'STNK, BPKB, pajak',
    color: Color(0xFFEA580C),
    emoji: '🚗',
  ),
  DocCategory(
    id: 'Pendidikan',
    label: 'Pendidikan',
    hint: 'Ijazah, rapor',
    color: Color(0xFF7C3AED),
    emoji: '🎓',
  ),
  DocCategory(
    id: 'Aset',
    label: 'Aset',
    hint: 'Sertifikat tanah, rumah',
    color: Color(0xFF059669),
    emoji: '🏠',
  ),
  DocCategory(
    id: 'Keluarga',
    label: 'Keluarga',
    hint: 'Akta lahir, buku nikah',
    color: Color(0xFFDB2777),
    emoji: '👨‍👩‍👧',
  ),
  DocCategory(
    id: 'Karier',
    label: 'Karier',
    hint: 'Paklaring, sertifikat kerja',
    color: Color(0xFF0891B2),
    emoji: '💼',
  ),
  DocCategory(
    id: 'Lainnya',
    label: 'Lainnya',
    hint: 'Dokumen bebas apa pun',
    color: Color(0xFF64748B),
    emoji: '📁',
  ),
];

class DocType {
  final String id;
  final String label;
  final String category;
  final bool hasExpiry;

  const DocType({
    required this.id,
    required this.label,
    required this.category,
    required this.hasExpiry,
  });
}

const List<DocType> kDocTypes = [
  DocType(id: 'KTP', label: 'KTP', category: 'Identitas', hasExpiry: false),
  DocType(id: 'KK', label: 'Kartu Keluarga (KK)', category: 'Identitas', hasExpiry: false),
  DocType(id: 'SIM A', label: 'SIM A', category: 'Identitas', hasExpiry: true),
  DocType(id: 'SIM C', label: 'SIM C', category: 'Identitas', hasExpiry: true),
  DocType(id: 'STNK', label: 'STNK', category: 'Kendaraan', hasExpiry: true),
  DocType(id: 'BPKB', label: 'BPKB', category: 'Kendaraan', hasExpiry: false),
  DocType(id: 'Paspor', label: 'Paspor', category: 'Identitas', hasExpiry: true),
  DocType(id: 'BPJS', label: 'BPJS', category: 'Identitas', hasExpiry: false),
  DocType(id: 'NPWP', label: 'NPWP', category: 'Identitas', hasExpiry: false),
  DocType(id: 'Ijazah', label: 'Ijazah', category: 'Pendidikan', hasExpiry: false),
  DocType(id: 'Sertifikat Tanah', label: 'Sertifikat Tanah', category: 'Aset', hasExpiry: false),
  DocType(id: 'Paklaring', label: 'Paklaring', category: 'Karier', hasExpiry: false),
  DocType(id: 'Sertifikat Pelatihan', label: 'Sertifikat Pelatihan', category: 'Karier', hasExpiry: true),
  DocType(id: 'Sertifikat Keahlian', label: 'Sertifikat Keahlian', category: 'Karier', hasExpiry: true),
  DocType(id: 'Kontrak Kerja', label: 'Kontrak Kerja', category: 'Karier', hasExpiry: true),
  DocType(id: 'Akta Lahir', label: 'Akta Kelahiran', category: 'Keluarga', hasExpiry: false),
  DocType(id: 'Buku Nikah', label: 'Buku Nikah', category: 'Keluarga', hasExpiry: false),
  DocType(id: 'Lainnya', label: 'Lainnya — tulis sendiri', category: 'Lainnya', hasExpiry: true),
];

class Member {
  final String id;
  final String name;
  final String? relation;

  const Member({
    required this.id,
    required this.name,
    this.relation,
  });

  factory Member.fromRow(Map<String, dynamic> row) {
    return Member(
      id: row['id'] as String,
      name: (row['name'] as String?) ?? '',
      relation: row['relation'] as String?,
    );
  }
}

class BerkasDocument {
  final String id;
  final String type;
  final String customName;
  final String number;
  final String ownerId;
  final String category;
  final String issuedAt;
  final String expiresAt;
  final bool lifetime;
  final String location;
  final String notes;
  final String photoFront;
  final String photoBack;
  final String createdAt;
  final String updatedAt;

  const BerkasDocument({
    required this.id,
    required this.type,
    this.customName = '',
    this.number = '',
    required this.ownerId,
    required this.category,
    this.issuedAt = '',
    this.expiresAt = '',
    required this.lifetime,
    this.location = '',
    this.notes = '',
    this.photoFront = '',
    this.photoBack = '',
    required this.createdAt,
    required this.updatedAt,
  });

  BerkasDocument copyWith({
    String? id,
    String? type,
    String? customName,
    String? number,
    String? ownerId,
    String? category,
    String? issuedAt,
    String? expiresAt,
    bool? lifetime,
    String? location,
    String? notes,
    String? photoFront,
    String? photoBack,
    String? createdAt,
    String? updatedAt,
  }) {
    return BerkasDocument(
      id: id ?? this.id,
      type: type ?? this.type,
      customName: customName ?? this.customName,
      number: number ?? this.number,
      ownerId: ownerId ?? this.ownerId,
      category: category ?? this.category,
      issuedAt: issuedAt ?? this.issuedAt,
      expiresAt: expiresAt ?? this.expiresAt,
      lifetime: lifetime ?? this.lifetime,
      location: location ?? this.location,
      notes: notes ?? this.notes,
      photoFront: photoFront ?? this.photoFront,
      photoBack: photoBack ?? this.photoBack,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
    );
  }
}

const List<int> kDefaultReminderDays = [90, 60, 30, 14, 7, 3, 1, 0];

class AppSettings {
  final bool autoReminder;
  final String reminderTime;
  final List<int> reminderDays;

  const AppSettings({
    required this.autoReminder,
    required this.reminderTime,
    required this.reminderDays,
  });

  static const AppSettings defaults = AppSettings(
    autoReminder: true,
    reminderTime: '07:00',
    reminderDays: kDefaultReminderDays,
  );

  AppSettings copyWith({
    bool? autoReminder,
    String? reminderTime,
    List<int>? reminderDays,
  }) {
    return AppSettings(
      autoReminder: autoReminder ?? this.autoReminder,
      reminderTime: reminderTime ?? this.reminderTime,
      reminderDays: reminderDays ?? this.reminderDays,
    );
  }
}

String docDisplayName(BerkasDocument doc) {
  if (doc.type == 'Lainnya') {
    final trimmed = doc.customName.trim();
    return trimmed.isNotEmpty ? trimmed : 'Dokumen Lainnya';
  }
  return doc.type;
}

DocCategory categoryOf(String id) {
  return kCategories.firstWhere(
    (c) => c.id == id,
    orElse: () => kCategories.last,
  );
}
