import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:open_filex/open_filex.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';
import 'package:url_launcher/url_launcher.dart';

import '../data/guides.dart';
import '../models/types.dart';
import '../services/store.dart';
import '../utils/doc_utils.dart';
import 'countdown_ring.dart';

class DocDetailSheet extends StatefulWidget {
  final BerkasDocument doc;
  final BerkasStore store;
  final VoidCallback onEdit;
  final VoidCallback onDelete;

  const DocDetailSheet({
    super.key,
    required this.doc,
    required this.store,
    required this.onEdit,
    required this.onDelete,
  });

  @override
  State<DocDetailSheet> createState() => _DocDetailSheetState();
}

class _DocDetailSheetState extends State<DocDetailSheet> {
  bool _showNumber = false;
  bool _renewMode = false;
  String _newExpiry = '';
  String _renewError = '';
  bool _confirmDelete = false;
  bool _showSharePanel = false;
  bool _sharingAll = false;
  String _shareNote = '';

  BerkasDocument get doc => widget.doc;
  String get docTitle => docDisplayName(doc);
  String get ownerName => widget.store.memberName(doc.ownerId);

  Future<File> _downloadToTemp(String url, String fileName) async {
    final resp = await http.get(Uri.parse(url));
    if (resp.statusCode < 200 || resp.statusCode >= 300) {
      throw Exception('Gagal mengunduh berkas (HTTP ${resp.statusCode})');
    }
    final dir = await getTemporaryDirectory();
    final file = File('${dir.path}/$fileName');
    await file.writeAsBytes(resp.bodyBytes, flush: true);
    return file;
  }

  String _buildShareMessage() {
    final lines = <String>['📄 *$docTitle* ($ownerName)'];
    if (_showNumber && doc.number.isNotEmpty) {
      lines.add('Nomor: ${doc.number}');
    }
    if (!doc.lifetime && doc.expiresAt.isNotEmpty) {
      lines.add('Berlaku s.d.: ${formatDate(doc.expiresAt)}');
    } else if (doc.lifetime) {
      lines.add('Masa berlaku: Seumur hidup');
    }
    if (doc.photoFront.isNotEmpty) {
      lines.add('\nBerkas Depan:\n${doc.photoFront}');
    }
    if (doc.photoBack.isNotEmpty) {
      lines.add('\nBerkas Belakang:\n${doc.photoBack}');
    }
    return lines.join('\n');
  }

  Future<void> _shareSingleFile(String url, String label) async {
    final isPdf = isPdfUrl(url);
    final ext = isPdf ? 'pdf' : 'jpg';
    final fileName = '${sanitizeFileName(docTitle)}-${sanitizeFileName(label)}.$ext';
    setState(() => _shareNote = '');
    try {
      final file = await _downloadToTemp(url, fileName);
      await SharePlus.instance.share(
        ShareParams(
          files: [XFile(file.path, mimeType: isPdf ? 'application/pdf' : 'image/jpeg')],
          text: '$docTitle ($label)',
          subject: '$docTitle — $label',
        ),
      );
    } catch (e) {
      if (mounted) {
        setState(() => _shareNote = 'Gagal membagikan berkas: $e');
      }
    }
  }

  Future<void> _shareAllFiles() async {
    setState(() {
      _sharingAll = true;
      _shareNote = '';
    });
    try {
      final base = sanitizeFileName('$docTitle-$ownerName');
      final xFiles = <XFile>[];
      if (doc.photoFront.isNotEmpty) {
        final isPdf = isPdfUrl(doc.photoFront);
        final f = await _downloadToTemp(doc.photoFront, '$base-depan.${isPdf ? 'pdf' : 'jpg'}');
        xFiles.add(XFile(f.path, mimeType: isPdf ? 'application/pdf' : 'image/jpeg'));
      }
      if (doc.photoBack.isNotEmpty) {
        final isPdf = isPdfUrl(doc.photoBack);
        final f = await _downloadToTemp(doc.photoBack, '$base-belakang.${isPdf ? 'pdf' : 'jpg'}');
        xFiles.add(XFile(f.path, mimeType: isPdf ? 'application/pdf' : 'image/jpeg'));
      }

      final summary = [
        '📄 $docTitle ($ownerName)',
        if (_showNumber && doc.number.isNotEmpty) 'Nomor: ${doc.number}',
        if (!doc.lifetime && doc.expiresAt.isNotEmpty) 'Berlaku s.d. ${formatDate(doc.expiresAt)}',
      ].join(' · ');

      if (xFiles.isNotEmpty) {
        await SharePlus.instance.share(
          ShareParams(files: xFiles, text: summary, subject: '$docTitle — $ownerName'),
        );
      } else {
        await SharePlus.instance.share(
          ShareParams(text: _buildShareMessage(), subject: '$docTitle — $ownerName'),
        );
      }
    } catch (e) {
      if (mounted) setState(() => _shareNote = 'Gagal menyiapkan berkas: $e');
    } finally {
      if (mounted) setState(() => _sharingAll = false);
    }
  }

  Future<void> _openExternalUrl(String url) async {
    final uri = Uri.parse(url);
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  Future<void> _openPdfExternally(String url, String label) async {
    try {
      final fileName = '${sanitizeFileName(docTitle)}-${sanitizeFileName(label)}.pdf';
      final file = await _downloadToTemp(url, fileName);
      final res = await OpenFilex.open(file.path, type: 'application/pdf');
      if (res.type != ResultType.done) {
        await _openExternalUrl(url);
      }
    } catch (_) {
      await _openExternalUrl(url);
    }
  }

  Future<void> _downloadIcs() async {
    try {
      final ics = buildIcsForDocs([doc], (_) => ownerName, widget.store.settings.reminderDays);
      final dir = await getTemporaryDirectory();
      final path =
          '${dir.path}/pengingat-${sanitizeFileName(docTitle)}-${sanitizeFileName(ownerName)}.ics';
      final file = File(path);
      await file.writeAsString(ics);
      final res = await OpenFilex.open(file.path, type: 'text/calendar');
      if (res.type != ResultType.done) {
        await SharePlus.instance.share(ShareParams(files: [XFile(file.path, mimeType: 'text/calendar')]));
      }
    } catch (e) {
      if (mounted) {
        setState(() => _shareNote = 'Gagal membuat file kalender: $e');
      }
    }
  }

  Future<void> _saveRenew() async {
    if (_newExpiry.isEmpty) return;
    setState(() => _renewError = '');
    try {
      await widget.store.updateDocument(doc.id, expiresAt: _newExpiry, lifetime: false);
      if (mounted) Navigator.pop(context);
    } catch (e) {
      if (mounted) setState(() => _renewError = e.toString());
    }
  }

  @override
  Widget build(BuildContext context) {
    final cat = categoryOf(doc.category);
    final guide = guideFor(doc.type);

    return DraggableScrollableSheet(
      expand: false,
      initialChildSize: 0.88,
      maxChildSize: 0.96,
      minChildSize: 0.5,
      builder: (context, scrollCtrl) {
        return Container(
          decoration: const BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
          ),
          child: ListView(
            controller: scrollCtrl,
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 28),
            children: [
              Center(
                child: Container(
                  width: 40,
                  height: 4,
                  margin: const EdgeInsets.only(bottom: 12),
                  decoration: BoxDecoration(
                    color: const Color(0xFFCBD5E1),
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
              ),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          docTitle,
                          style: const TextStyle(
                            fontSize: 19,
                            fontWeight: FontWeight.w800,
                            color: Color(0xFF0F172A),
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          '$ownerName · ${cat.label}',
                          style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    onPressed: () => Navigator.pop(context),
                    icon: const Icon(Icons.close_rounded),
                    style: IconButton.styleFrom(backgroundColor: const Color(0xFFF1F5F9)),
                  ),
                ],
              ),
              const SizedBox(height: 12),

              // Status + Alarm Kalender HP
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: const Color(0xFFF8FAFC),
                  borderRadius: BorderRadius.circular(18),
                ),
                child: Column(
                  children: [
                    Row(
                      children: [
                        CountdownRing(doc: doc, size: 72),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                statusLabel(doc),
                                style: const TextStyle(
                                  fontSize: 14,
                                  fontWeight: FontWeight.w800,
                                  color: Color(0xFF0F172A),
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                doc.lifetime
                                    ? 'Tanpa tanggal habis'
                                    : 'Berlaku s.d. ${formatDate(doc.expiresAt)}',
                                style: const TextStyle(fontSize: 13, color: Color(0xFF64748B)),
                              ),
                              if (doc.issuedAt.isNotEmpty)
                                Text(
                                  'Terbit: ${formatDate(doc.issuedAt)}',
                                  style: const TextStyle(fontSize: 13, color: Color(0xFF64748B)),
                                ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    if (!doc.lifetime && doc.expiresAt.isNotEmpty) ...[
                      const Divider(height: 20),
                      Row(
                        children: [
                          Expanded(
                            child: OutlinedButton(
                              onPressed: _downloadIcs,
                              style: OutlinedButton.styleFrom(
                                backgroundColor: Colors.white,
                                side: const BorderSide(color: Color(0xFFBFDBFE)),
                                foregroundColor: const Color(0xFF1D4ED8),
                                padding: const EdgeInsets.symmetric(vertical: 8),
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(12),
                                ),
                              ),
                              child: const Text(
                                '📅 Pasang Alarm Kalender HP',
                                style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700),
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          OutlinedButton(
                            onPressed: () =>
                                _openExternalUrl(googleCalendarUrlForDoc(doc, ownerName)),
                            style: OutlinedButton.styleFrom(
                              backgroundColor: Colors.white,
                              foregroundColor: const Color(0xFF334155),
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                            ),
                            child: const Text(
                              'Google Cal ↗',
                              style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 14),

              // Detail fields
              _infoRow(
                'Nomor dokumen',
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Flexible(
                      child: Text(
                        _showNumber
                            ? (doc.number.isEmpty ? '—' : doc.number)
                            : maskNumber(doc.number),
                        style: const TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFF0F172A),
                        ),
                      ),
                    ),
                    if (doc.number.isNotEmpty) ...[
                      const SizedBox(width: 6),
                      GestureDetector(
                        onTap: () => setState(() => _showNumber = !_showNumber),
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: const Color(0xFFDBEAFE),
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            _showNumber ? 'Sembunyikan' : 'Tampilkan',
                            style: const TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              color: Color(0xFF1D4ED8),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 8),
              _infoRow(
                'Lokasi fisik',
                Text(
                  doc.location.isEmpty ? '—' : doc.location,
                  textAlign: TextAlign.right,
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF0F172A),
                  ),
                ),
              ),
              if (doc.notes.isNotEmpty) ...[
                const SizedBox(height: 8),
                const Text('Catatan', style: TextStyle(fontSize: 13, color: Color(0xFF64748B))),
                const SizedBox(height: 2),
                Text(
                  doc.notes,
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                    color: Color(0xFF0F172A),
                  ),
                ),
              ],

              // File Previews
              if (doc.photoFront.isNotEmpty) ...[
                const SizedBox(height: 16),
                _buildFilePreview(doc.photoFront, 'Berkas Depan'),
              ],
              if (doc.photoBack.isNotEmpty) ...[
                const SizedBox(height: 10),
                _buildFilePreview(doc.photoBack, 'Berkas Belakang'),
              ],

              // Share Panel
              const SizedBox(height: 16),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: const Color(0xFFF8FAFC),
                  borderRadius: BorderRadius.circular(18),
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
                                'Kirim / Bagikan Berkas',
                                style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w800,
                                  color: Color(0xFF1E293B),
                                ),
                              ),
                              Text(
                                'Kirim file asli atau tautan via WhatsApp, Telegram, dll.',
                                style: TextStyle(fontSize: 11, color: Color(0xFF64748B)),
                              ),
                            ],
                          ),
                        ),
                        OutlinedButton(
                          onPressed: () => setState(() => _showSharePanel = !_showSharePanel),
                          style: OutlinedButton.styleFrom(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                            backgroundColor: Colors.white,
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                          ),
                          child: Text(
                            _showSharePanel ? 'Tutup opsi' : 'Opsi lain ▾',
                            style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        Expanded(
                          child: FilledButton(
                            onPressed: _sharingAll ? null : _shareAllFiles,
                            style: FilledButton.styleFrom(
                              backgroundColor: const Color(0xFF2563EB),
                              padding: const EdgeInsets.symmetric(vertical: 10),
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                            ),
                            child: Text(
                              _sharingAll ? 'Menyiapkan…' : '📤 Kirim File',
                              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                            ),
                          ),
                        ),
                        const SizedBox(width: 6),
                        Expanded(
                          child: FilledButton(
                            onPressed: () {
                              final msg = Uri.encodeComponent(_buildShareMessage());
                              _openExternalUrl('https://wa.me/?text=$msg');
                            },
                            style: FilledButton.styleFrom(
                              backgroundColor: const Color(0xFF25D366),
                              padding: const EdgeInsets.symmetric(vertical: 10),
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                            ),
                            child: const Text(
                              'WhatsApp',
                              style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                            ),
                          ),
                        ),
                        const SizedBox(width: 6),
                        Expanded(
                          child: FilledButton(
                            onPressed: () {
                              final primaryUrl =
                                  doc.photoFront.isNotEmpty ? doc.photoFront : doc.photoBack;
                              final summaryLines = [
                                '📄 $docTitle ($ownerName)',
                                if (_showNumber && doc.number.isNotEmpty) 'Nomor: ${doc.number}',
                                if (!doc.lifetime && doc.expiresAt.isNotEmpty)
                                  'Berlaku s.d.: ${formatDate(doc.expiresAt)}',
                                if (doc.photoFront.isNotEmpty && doc.photoBack.isNotEmpty)
                                  '\nBerkas Belakang:\n${doc.photoBack}',
                              ].join('\n');
                              final urlPart =
                                  primaryUrl.isNotEmpty ? 'url=${Uri.encodeComponent(primaryUrl)}&' : '';
                              _openExternalUrl(
                                'https://t.me/share/url?${urlPart}text=${Uri.encodeComponent(summaryLines)}',
                              );
                            },
                            style: FilledButton.styleFrom(
                              backgroundColor: const Color(0xFF0088CC),
                              padding: const EdgeInsets.symmetric(vertical: 10),
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                            ),
                            child: const Text(
                              'Telegram',
                              style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                            ),
                          ),
                        ),
                      ],
                    ),
                    if (_showSharePanel) ...[
                      const Divider(height: 18),
                      OutlinedButton(
                        onPressed: () async {
                          await Clipboard.setData(ClipboardData(text: _buildShareMessage()));
                          if (mounted) {
                            setState(() => _shareNote = 'Info & tautan berkas berhasil disalin!');
                          }
                        },
                        style: OutlinedButton.styleFrom(
                          backgroundColor: Colors.white,
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                        ),
                        child: const Text(
                          '📋 Salin info & tautan berkas',
                          style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Tips: Tombol "📤 Kirim File" akan melampirkan file foto/PDF asli langsung ke WhatsApp atau Telegram. ${_showNumber || doc.number.isEmpty ? "" : "(Ketuk Tampilkan nomor penuh di atas jika ingin menyertakan nomor dokumen)."}',
                        style: const TextStyle(fontSize: 11, color: Color(0xFF64748B)),
                      ),
                    ],
                    if (_shareNote.isNotEmpty) ...[
                      const SizedBox(height: 8),
                      Text(
                        _shareNote,
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: Color(0xFF047857),
                        ),
                      ),
                    ],
                  ],
                ),
              ),

              // Renewal Guide
              if (guide != null) ...[
                const SizedBox(height: 16),
                Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: const Color(0xFFEFF6FF),
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(color: const Color(0xFFDBEAFE)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        guide.title,
                        style: const TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w800,
                          color: Color(0xFF1E3A8A),
                        ),
                      ),
                      const SizedBox(height: 8),
                      ...guide.steps.asMap().entries.map(
                            (e) => Padding(
                              padding: const EdgeInsets.only(bottom: 4),
                              child: Text(
                                '${e.key + 1}. ${e.value}',
                                style: const TextStyle(fontSize: 13, color: Color(0xFF334155)),
                              ),
                            ),
                          ),
                      ...guide.notes.map(
                        (n) => Padding(
                          padding: const EdgeInsets.only(top: 6),
                          child: Text(
                            '⚠ $n',
                            style: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              color: Color(0xFF475569),
                            ),
                          ),
                        ),
                      ),
                      ...guide.links.map(
                        (l) => TextButton(
                          onPressed: () => _openExternalUrl(l.url),
                          style: TextButton.styleFrom(padding: EdgeInsets.zero),
                          child: Text(
                            '${l.label} ↗',
                            style: const TextStyle(
                              fontWeight: FontWeight.w700,
                              color: Color(0xFF1D4ED8),
                              decoration: TextDecoration.underline,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],

              // Tandai sudah diurus
              const SizedBox(height: 16),
              if (_renewMode)
                Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: const Color(0xFFECFDF5),
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(color: const Color(0xFFA7F3D0)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const Text(
                        'Tanggal habis yang baru',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFF475569),
                        ),
                      ),
                      const SizedBox(height: 6),
                      InkWell(
                        onTap: () async {
                          final picked = await showDatePicker(
                            context: context,
                            initialDate: DateTime.now().add(const Duration(days: 365)),
                            firstDate: DateTime(2000),
                            lastDate: DateTime(2100),
                          );
                          if (picked != null) setState(() => _newExpiry = toIsoDate(picked));
                        },
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: const Color(0xFFCBD5E1)),
                          ),
                          child: Text(
                            _newExpiry.isEmpty ? 'Pilih tanggal habis baru' : formatDate(_newExpiry),
                            style: TextStyle(
                              fontSize: 14,
                              color: _newExpiry.isEmpty
                                  ? const Color(0xFF94A3B8)
                                  : const Color(0xFF0F172A),
                            ),
                          ),
                        ),
                      ),
                      if (_renewError.isNotEmpty) ...[
                        const SizedBox(height: 6),
                        Text(
                          _renewError,
                          style: const TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: Color(0xFFB91C1C),
                          ),
                        ),
                      ],
                      const SizedBox(height: 10),
                      Row(
                        children: [
                          Expanded(
                            child: OutlinedButton(
                              onPressed: () => setState(() => _renewMode = false),
                              style: OutlinedButton.styleFrom(backgroundColor: Colors.white),
                              child: const Text('Batal'),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: FilledButton(
                              onPressed: _newExpiry.isEmpty ? null : _saveRenew,
                              style: FilledButton.styleFrom(backgroundColor: const Color(0xFF059669)),
                              child: const Text('Simpan tanggal baru'),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                )
              else
                FilledButton(
                  onPressed: () => setState(() => _renewMode = true),
                  style: FilledButton.styleFrom(
                    backgroundColor: const Color(0xFF059669),
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                  ),
                  child: const Text(
                    '✓ Tandai sudah diurus',
                    style: TextStyle(fontWeight: FontWeight.w800),
                  ),
                ),

              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: widget.onEdit,
                      style: OutlinedButton.styleFrom(
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                      ),
                      child: const Text('Ubah', style: TextStyle(fontWeight: FontWeight.w700)),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: FilledButton(
                      onPressed: () {
                        if (_confirmDelete) {
                          widget.onDelete();
                        } else {
                          setState(() => _confirmDelete = true);
                        }
                      },
                      style: FilledButton.styleFrom(
                        backgroundColor:
                            _confirmDelete ? const Color(0xFFDC2626) : const Color(0xFFFEF2F2),
                        foregroundColor:
                            _confirmDelete ? Colors.white : const Color(0xFFB91C1C),
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                      ),
                      child: Text(
                        _confirmDelete ? 'Ketuk lagi untuk hapus' : 'Hapus',
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _infoRow(String label, Widget value) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: const TextStyle(fontSize: 13, color: Color(0xFF64748B))),
        const SizedBox(width: 12),
        Flexible(child: value),
      ],
    );
  }

  Widget _buildFilePreview(String url, String label) {
    final isPdf = isPdfUrl(url);
    if (isPdf) {
      return Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: const Color(0xFFF8FAFC),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: const Color(0xFFE2E8F0)),
        ),
        child: Column(
          children: [
            Row(
              children: [
                Container(
                  width: 42,
                  height: 42,
                  decoration: BoxDecoration(
                    color: const Color(0xFFFEE2E2),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text('📄', style: TextStyle(fontSize: 16, height: 1)),
                      Text(
                        'PDF',
                        style: TextStyle(
                          fontSize: 9,
                          fontWeight: FontWeight.w800,
                          color: Color(0xFFB91C1C),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '$label (PDF)',
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w800,
                          color: Color(0xFF1E293B),
                        ),
                      ),
                      const Text(
                        'Ketuk Buka untuk membaca dokumen PDF',
                        style: TextStyle(fontSize: 11, color: Color(0xFF64748B)),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: FilledButton(
                    onPressed: () => _shareSingleFile(url, label),
                    style: FilledButton.styleFrom(
                      backgroundColor: const Color(0xFF059669),
                      padding: const EdgeInsets.symmetric(vertical: 8),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                    ),
                    child: const Text('Bagikan', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: FilledButton(
                    onPressed: () => _openPdfExternally(url, label),
                    style: FilledButton.styleFrom(
                      backgroundColor: const Color(0xFF2563EB),
                      padding: const EdgeInsets.symmetric(vertical: 8),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                    ),
                    child: const Text('Buka PDF ↗', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                  ),
                ),
              ],
            ),
          ],
        ),
      );
    }

    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: const Color(0xFFF8FAFC),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Column(
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                label,
                style: const TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  color: Color(0xFF475569),
                ),
              ),
              Row(
                children: [
                  GestureDetector(
                    onTap: () => _shareSingleFile(url, label),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: const Color(0xFF059669),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: const Text(
                        'Bagikan',
                        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Colors.white),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  GestureDetector(
                    onTap: () => _showImageFullscreen(url, label),
                    child: const Text(
                      'Perbesar ↗',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: Color(0xFF2563EB),
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
          const SizedBox(height: 8),
          GestureDetector(
            onTap: () => _showImageFullscreen(url, label),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: Image.network(
                url,
                height: 220,
                width: double.infinity,
                fit: BoxFit.contain,
                errorBuilder: (_, err, st) => const Padding(
                  padding: EdgeInsets.all(20),
                  child: Text('Gagal memuat gambar'),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  void _showImageFullscreen(String url, String label) {
    showDialog<void>(
      context: context,
      builder: (ctx) => Dialog.fullscreen(
        backgroundColor: Colors.black,
        child: Stack(
          children: [
            Center(
              child: InteractiveViewer(
                child: Image.network(url, fit: BoxFit.contain),
              ),
            ),
            Positioned(
              top: 40,
              right: 16,
              child: IconButton(
                onPressed: () => Navigator.pop(ctx),
                icon: const Icon(Icons.close_rounded, color: Colors.white, size: 28),
                style: IconButton.styleFrom(backgroundColor: Colors.black54),
              ),
            ),
            Positioned(
              top: 48,
              left: 20,
              child: Text(
                label,
                style: const TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w700),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
