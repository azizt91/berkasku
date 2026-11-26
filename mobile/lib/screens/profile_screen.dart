import 'dart:io';

import 'package:flutter/material.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';

import '../models/types.dart';
import '../services/store.dart';
import '../utils/doc_utils.dart';
import '../widgets/sticky_header.dart';

class ProfileScreen extends StatefulWidget {
  final BerkasStore store;
  final ValueChanged<String> onOpenMemberDocs;

  const ProfileScreen({
    super.key,
    required this.store,
    required this.onOpenMemberDocs,
  });

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  final _nameCtrl = TextEditingController();
  final _relCtrl = TextEditingController();
  String _note = '';

  String? _editingMemberId;
  final _editNameCtrl = TextEditingController();
  final _editRelCtrl = TextEditingController();
  String? _confirmDeleteMemberId;

  bool _showPassForm = false;
  final _newPassCtrl = TextEditingController();
  final _confirmPassCtrl = TextEditingController();
  String _passErr = '';
  String _passMsg = '';
  bool _passBusy = false;

  bool _confirmSignOut = false;
  bool _confirmClear = false;

  @override
  void dispose() {
    _nameCtrl.dispose();
    _relCtrl.dispose();
    _editNameCtrl.dispose();
    _editRelCtrl.dispose();
    _newPassCtrl.dispose();
    _confirmPassCtrl.dispose();
    super.dispose();
  }

  void _setNote(String msg) {
    setState(() => _note = msg);
    Future.delayed(const Duration(seconds: 3), () {
      if (mounted && _note == msg) setState(() => _note = '');
    });
  }

  Future<void> _addMember() async {
    final name = _nameCtrl.text.trim();
    if (name.isEmpty) {
      _setNote('Isi dulu nama anggota keluarga.');
      return;
    }
    try {
      await widget.store.addMember(name, _relCtrl.text.trim());
      _nameCtrl.clear();
      _relCtrl.clear();
      _setNote('Anggota "$name" ditambahkan.');
    } catch (e) {
      _setNote('Gagal menambah anggota: $e');
    }
  }

  Future<void> _saveEditMember(String id) async {
    final name = _editNameCtrl.text.trim();
    if (name.isEmpty) {
      _setNote('Nama anggota keluarga tidak boleh kosong.');
      return;
    }
    try {
      await widget.store.updateMember(id, name, _editRelCtrl.text.trim());
      setState(() => _editingMemberId = null);
      _setNote('Data anggota keluarga diperbarui.');
    } catch (e) {
      _setNote('Gagal mengubah anggota: $e');
    }
  }

  Future<void> _changePassword() async {
    setState(() {
      _passErr = '';
      _passMsg = '';
    });
    if (_newPassCtrl.text.length < 6) {
      setState(() => _passErr = 'Password baru minimal 6 karakter.');
      return;
    }
    if (_newPassCtrl.text != _confirmPassCtrl.text) {
      setState(() => _passErr = 'Konfirmasi password tidak cocok.');
      return;
    }
    setState(() => _passBusy = true);
    try {
      final err = await widget.store.updatePassword(_newPassCtrl.text);
      if (!mounted) return;
      if (err != null) {
        setState(() => _passErr = err);
      } else {
        setState(() {
          _passMsg = 'Password berhasil diperbarui.';
          _newPassCtrl.clear();
          _confirmPassCtrl.clear();
        });
        Future.delayed(const Duration(milliseconds: 1400), () {
          if (mounted) setState(() => _showPassForm = false);
        });
      }
    } finally {
      if (mounted) setState(() => _passBusy = false);
    }
  }

  Future<void> _exportCsv() async {
    String esc(String val) => '"${val.replaceAll('"', '""')}"';
    final headers = [
      'Nama Dokumen',
      'Kategori',
      'Pemilik',
      'Nomor Dokumen',
      'Tanggal Terbit',
      'Tanggal Habis',
      'Status',
      'Lokasi Fisik',
      'Lampiran Berkas',
      'Catatan',
    ];
    final rows = widget.store.documents.map((d) => [
          esc(docDisplayName(d)),
          esc(d.category),
          esc(widget.store.memberName(d.ownerId)),
          esc(d.number),
          esc(d.issuedAt.isNotEmpty ? formatDate(d.issuedAt) : ''),
          esc(d.lifetime ? 'Seumur hidup' : (d.expiresAt.isNotEmpty ? formatDate(d.expiresAt) : '')),
          esc(statusLabel(d)),
          esc(d.location),
          esc((d.photoFront.isNotEmpty || d.photoBack.isNotEmpty) ? 'Ada' : 'Belum ada'),
          esc(d.notes),
        ].join(','));

    final csv = '\uFEFF${[headers.map(esc).join(','), ...rows].join('\r\n')}';
    final dir = await getTemporaryDirectory();
    final dateStr = toIsoDate(DateTime.now());
    final file = File('${dir.path}/rekap-berkasku-$dateStr.csv');
    await file.writeAsString(csv);
    await SharePlus.instance.share(
      ShareParams(
        files: [XFile(file.path, mimeType: 'text/csv')],
        subject: 'Rekap Dokumen BerkasKu ($dateStr)',
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final docs = widget.store.documents;
    final members = widget.store.members;

    final activeCount = docs.where((d) {
      final s = docStatus(d);
      return s == DocStatus.ok || s == DocStatus.lifetime;
    }).length;
    final attentionCount = docs.where((d) {
      final s = docStatus(d);
      return s == DocStatus.expired || s == DocStatus.urgent || s == DocStatus.soon;
    }).length;
    final withFileCount = docs.where((d) => d.photoFront.isNotEmpty || d.photoBack.isNotEmpty).length;

    return Column(
      children: [
        StickyHeader(
          title: 'Profil',
          subtitle: 'Kelola akun, keluarga & rekap dokumen',
          action: Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
              color: const Color(0xFFD1FAE5),
              borderRadius: BorderRadius.circular(999),
            ),
            child: const Text(
              '● Cloud',
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w700,
                color: Color(0xFF047857),
              ),
            ),
          ),
        ),
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 110),
            children: [
              // 1. Akun & Keamanan
        _card(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Akun & Keamanan',
                          style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          widget.store.user?.email ?? '—',
                          style: const TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w700,
                            color: Color(0xFF1D4ED8),
                          ),
                        ),
                      ],
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                    decoration: BoxDecoration(
                      color: const Color(0xFFD1FAE5),
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: const Text(
                      '● Tersinkron Cloud',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        color: Color(0xFF047857),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              const Text(
                'Seluruh dokumen dan berkas PDF/Foto tersimpan otomatis di akun Supabase Anda dan aman diakses dari perangkat mana saja.',
                style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
              ),

              if (_showPassForm) ...[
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
                      const Text(
                        'Ubah Password Akun',
                        style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800),
                      ),
                      const SizedBox(height: 8),
                      TextField(
                        controller: _newPassCtrl,
                        obscureText: true,
                        decoration: _deco('Password baru (min. 6 karakter)'),
                      ),
                      const SizedBox(height: 8),
                      TextField(
                        controller: _confirmPassCtrl,
                        obscureText: true,
                        decoration: _deco('Ulangi password baru'),
                      ),
                      if (_passErr.isNotEmpty) ...[
                        const SizedBox(height: 6),
                        Text(
                          _passErr,
                          style: const TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: Color(0xFFDC2626),
                          ),
                        ),
                      ],
                      if (_passMsg.isNotEmpty) ...[
                        const SizedBox(height: 6),
                        Text(
                          _passMsg,
                          style: const TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: Color(0xFF059669),
                          ),
                        ),
                      ],
                      const SizedBox(height: 10),
                      Row(
                        children: [
                          Expanded(
                            child: OutlinedButton(
                              onPressed: () => setState(() => _showPassForm = false),
                              style: OutlinedButton.styleFrom(backgroundColor: Colors.white),
                              child: const Text('Batal', style: TextStyle(fontSize: 12)),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: FilledButton(
                              onPressed: _passBusy ? null : _changePassword,
                              style: FilledButton.styleFrom(backgroundColor: const Color(0xFF2563EB)),
                              child: Text(
                                _passBusy ? 'Menyimpan…' : 'Simpan Password',
                                style: const TextStyle(fontSize: 12),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ],

              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () => setState(() {
                        _showPassForm = !_showPassForm;
                        _passErr = '';
                        _passMsg = '';
                      }),
                      style: OutlinedButton.styleFrom(
                        padding: const EdgeInsets.symmetric(vertical: 12),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                      child: const Text(
                        '🔒 Ubah Password',
                        style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: FilledButton(
                      onPressed: () {
                        if (_confirmSignOut) {
                          widget.store.signOut();
                        } else {
                          setState(() => _confirmSignOut = true);
                          Future.delayed(const Duration(seconds: 3), () {
                            if (mounted) setState(() => _confirmSignOut = false);
                          });
                        }
                      },
                      style: FilledButton.styleFrom(
                        backgroundColor: _confirmSignOut ? const Color(0xFFDC2626) : Colors.white,
                        foregroundColor: _confirmSignOut ? Colors.white : const Color(0xFF334155),
                        side: _confirmSignOut
                            ? null
                            : const BorderSide(color: Color(0xFFCBD5E1)),
                        padding: const EdgeInsets.symmetric(vertical: 12),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                      child: Text(
                        _confirmSignOut ? 'Ketuk lagi utk Keluar' : 'Keluar Akun',
                        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // 2. Ringkasan Dokumen
        _card(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    'Ringkasan Dokumen',
                    style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800),
                  ),
                  if (docs.isNotEmpty)
                    GestureDetector(
                      onTap: _exportCsv,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                        decoration: BoxDecoration(
                          color: const Color(0xFFEFF6FF),
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: const Text(
                          '📥 Unduh Rekap (CSV)',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: Color(0xFF1D4ED8),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  _statTile('$activeCount', 'Aktif / Aman', const Color(0xFFECFDF5), const Color(0xFF047857)),
                  const SizedBox(width: 8),
                  _statTile('$attentionCount', 'Perlu Diurus', const Color(0xFFFFFBEB), const Color(0xFFB45309)),
                  const SizedBox(width: 8),
                  _statTile('$withFileCount/${docs.length}', 'Ada Berkas', const Color(0xFFEFF6FF), const Color(0xFF1D4ED8)),
                ],
              ),
              const SizedBox(height: 10),
              Text(
                'Total ${docs.length} dokumen untuk ${members.length} anggota keluarga. Berkas tersimpan di Storage private khusus akun Anda.',
                style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // 3. Anggota Keluarga
        _card(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text(
                'Anggota Keluarga',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 2),
              const Text(
                'Ketuk nama anggota untuk melihat semua dokumen miliknya.',
                style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
              ),
              const SizedBox(height: 10),

              if (members.isEmpty)
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF8FAFC),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Text(
                    'Belum ada anggota keluarga. Tambahkan di bawah supaya setiap dokumen memiliki pemilik.',
                    style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                  ),
                )
              else
                ...members.map((m) {
                  final count = docs.where((d) => d.ownerId == m.id).length;
                  final isEditing = _editingMemberId == m.id;
                  final isConfirm = _confirmDeleteMemberId == m.id;

                  if (isEditing) {
                    return Container(
                      margin: const EdgeInsets.only(bottom: 8),
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: const Color(0xFFEFF6FF),
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: const Color(0xFFBFDBFE)),
                      ),
                      child: Column(
                        children: [
                          TextField(controller: _editNameCtrl, decoration: _deco('Nama anggota')),
                          const SizedBox(height: 8),
                          TextField(
                            controller: _editRelCtrl,
                            decoration: _deco('Hubungan (misal: Ayah / Ibu / Anak)'),
                          ),
                          const SizedBox(height: 8),
                          Row(
                            children: [
                              Expanded(
                                child: OutlinedButton(
                                  onPressed: () => setState(() => _editingMemberId = null),
                                  style: OutlinedButton.styleFrom(backgroundColor: Colors.white),
                                  child: const Text('Batal', style: TextStyle(fontSize: 12)),
                                ),
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: FilledButton(
                                  onPressed: () => _saveEditMember(m.id),
                                  style: FilledButton.styleFrom(
                                    backgroundColor: const Color(0xFF2563EB),
                                  ),
                                  child: const Text('Simpan', style: TextStyle(fontSize: 12)),
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    );
                  }

                  return Container(
                    margin: const EdgeInsets.only(bottom: 8),
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                    decoration: BoxDecoration(
                      color: const Color(0xFFF8FAFC),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: InkWell(
                            onTap: () => widget.onOpenMemberDocs(m.id),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  m.relation != null && m.relation!.isNotEmpty
                                      ? '${m.name} · ${m.relation}'
                                      : m.name,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 14,
                                    fontWeight: FontWeight.w700,
                                    color: Color(0xFF1E293B),
                                  ),
                                ),
                                Text(
                                  'Lihat $count dokumen →',
                                  style: const TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w600,
                                    color: Color(0xFF2563EB),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        GestureDetector(
                          onTap: () => setState(() {
                            _editingMemberId = m.id;
                            _editNameCtrl.text = m.name;
                            _editRelCtrl.text = m.relation ?? '';
                            _confirmDeleteMemberId = null;
                          }),
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                            decoration: BoxDecoration(
                              color: Colors.white,
                              borderRadius: BorderRadius.circular(999),
                              border: Border.all(color: const Color(0xFFCBD5E1)),
                            ),
                            child: const Text(
                              'Ubah',
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w700,
                                color: Color(0xFF334155),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 6),
                        GestureDetector(
                          onTap: () {
                            if (isConfirm) {
                              widget.store.deleteMember(m.id);
                              setState(() => _confirmDeleteMemberId = null);
                            } else {
                              setState(() => _confirmDeleteMemberId = m.id);
                              Future.delayed(const Duration(seconds: 3), () {
                                if (mounted && _confirmDeleteMemberId == m.id) {
                                  setState(() => _confirmDeleteMemberId = null);
                                }
                              });
                            }
                          },
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                            decoration: BoxDecoration(
                              color: isConfirm ? const Color(0xFFDC2626) : const Color(0xFFFEF2F2),
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Text(
                              isConfirm ? 'Yakin hapus?' : 'Hapus',
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w700,
                                color: isConfirm ? Colors.white : const Color(0xFFB91C1C),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  );
                }),

              const Divider(height: 22),
              TextField(controller: _nameCtrl, decoration: _deco('Nama anggota baru')),
              const SizedBox(height: 8),
              TextField(
                controller: _relCtrl,
                decoration: _deco('Hubungan (opsional), misal: Ayah / Ibu / Anak'),
              ),
              const SizedBox(height: 10),
              FilledButton(
                onPressed: _addMember,
                style: FilledButton.styleFrom(
                  backgroundColor: const Color(0xFF2563EB),
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                ),
                child: const Text(
                  '+ Tambah anggota keluarga',
                  style: TextStyle(fontWeight: FontWeight.w700),
                ),
              ),
              if (_note.isNotEmpty) ...[
                const SizedBox(height: 8),
                Text(
                  _note,
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: Color(0xFF059669),
                  ),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 14),

        // 4. Reset Akun
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: const Color(0xFFFEF2F2),
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: const Color(0xFFFECACA)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text(
                'Reset Akun',
                style: TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w800,
                  color: Color(0xFF991B1B),
                ),
              ),
              const SizedBox(height: 4),
              const Text(
                'Menghapus seluruh dokumen, berkas foto/PDF di Storage, dan daftar anggota keluarga pada akun ini hingga bersih dari awal.',
                style: TextStyle(fontSize: 12, color: Color(0xFFB91C1C)),
              ),
              const SizedBox(height: 12),
              FilledButton(
                onPressed: () async {
                  if (_confirmClear) {
                    await widget.store.clearAll();
                    if (mounted) {
                      setState(() => _confirmClear = false);
                      _setNote('Semua data berhasil dibersihkan.');
                    }
                  } else {
                    setState(() => _confirmClear = true);
                    Future.delayed(const Duration(seconds: 4), () {
                      if (mounted) setState(() => _confirmClear = false);
                    });
                  }
                },
                style: FilledButton.styleFrom(
                  backgroundColor: const Color(0xFFDC2626),
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                ),
                child: Text(
                  _confirmClear ? 'Ketuk sekali lagi untuk mereset semua data' : 'Hapus semua data',
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 18),
        const Text(
          'BerkasKu v1.0 · Penyimpanan Dokumen Keluarga & Pengingat Masa Berlaku',
          textAlign: TextAlign.center,
          style: TextStyle(fontSize: 11, color: Color(0xFF94A3B8)),
        ),
      ],
    ),
        ),
      ],
    );
  }

  Widget _card({required Widget child}) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: child,
    );
  }

  Widget _statTile(String value, String label, Color bg, Color fg) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 6),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(14)),
        child: Column(
          children: [
            Text(
              value,
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: fg),
            ),
            const SizedBox(height: 2),
            Text(
              label,
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: fg),
            ),
          ],
        ),
      ),
    );
  }

  InputDecoration _deco(String hint) {
    return InputDecoration(
      hintText: hint,
      hintStyle: const TextStyle(color: Color(0xFF94A3B8), fontSize: 13),
      filled: true,
      fillColor: Colors.white,
      contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: Color(0xFFCBD5E1)),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: Color(0xFFCBD5E1)),
      ),
    );
  }
}
