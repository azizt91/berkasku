import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../models/types.dart';
import '../services/store.dart';
import '../utils/doc_utils.dart';

const int _maxPdfBytes = 10 * 1024 * 1024; // 10 MB

class DocFormSheet extends StatefulWidget {
  final BerkasStore store;
  final BerkasDocument? initial;
  final ValueChanged<BerkasDocument> onSaved;
  final VoidCallback onCancel;

  const DocFormSheet({
    super.key,
    required this.store,
    this.initial,
    required this.onSaved,
    required this.onCancel,
  });

  @override
  State<DocFormSheet> createState() => _DocFormSheetState();
}

class _DocFormSheetState extends State<DocFormSheet> {
  late String _category;
  late String _type;
  late String _ownerId;
  late bool _lifetime;
  late String _issuedAt;
  late String _expiresAt;

  late final TextEditingController _customNameCtrl;
  late final TextEditingController _numberCtrl;
  late final TextEditingController _locationCtrl;
  late final TextEditingController _notesCtrl;
  final TextEditingController _newMemberCtrl = TextEditingController();

  UploadPayload? _newFront;
  bool _removeFront = false;
  UploadPayload? _newBack;
  bool _removeBack = false;

  String _error = '';
  bool _saving = false;
  final ImagePicker _imagePicker = ImagePicker();

  @override
  void initState() {
    super.initState();
    final init = widget.initial;
    _category = init?.category ?? 'Identitas';
    _type = init?.type ?? 'KTP';
    _ownerId = init?.ownerId ?? '';
    _lifetime = init?.lifetime ?? false;
    _issuedAt = init?.issuedAt ?? '';
    _expiresAt = init?.expiresAt ?? '';
    _customNameCtrl = TextEditingController(text: init?.customName ?? '');
    _numberCtrl = TextEditingController(text: init?.number ?? '');
    _locationCtrl = TextEditingController(text: init?.location ?? '');
    _notesCtrl = TextEditingController(text: init?.notes ?? '');
  }

  @override
  void dispose() {
    _customNameCtrl.dispose();
    _numberCtrl.dispose();
    _locationCtrl.dispose();
    _notesCtrl.dispose();
    _newMemberCtrl.dispose();
    super.dispose();
  }

  List<DocType> get _typesForCategory =>
      kDocTypes.where((t) => t.category == _category).toList();

  Future<void> _pickDate(bool isIssued) async {
    final current = parseIsoDate(isIssued ? _issuedAt : _expiresAt) ?? DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: current,
      firstDate: DateTime(1950),
      lastDate: DateTime(2100),
    );
    if (picked == null) return;
    setState(() {
      if (isIssued) {
        _issuedAt = toIsoDate(picked);
      } else {
        _expiresAt = toIsoDate(picked);
      }
    });
  }

  Future<void> _pickAttachment(bool isFront) async {
    final action = await showModalBottomSheet<String>(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 40,
                height: 4,
                margin: const EdgeInsets.only(bottom: 12),
                decoration: BoxDecoration(
                  color: const Color(0xFFCBD5E1),
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
              const Text(
                'Pilih sumber berkas',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 8),
              ListTile(
                leading: const Icon(Icons.camera_alt_rounded, color: Color(0xFF2563EB)),
                title: const Text('Ambil Foto dari Kamera', style: TextStyle(fontWeight: FontWeight.w600)),
                onTap: () => Navigator.pop(ctx, 'camera'),
              ),
              ListTile(
                leading: const Icon(Icons.photo_library_rounded, color: Color(0xFF059669)),
                title: const Text('Pilih Foto dari Galeri', style: TextStyle(fontWeight: FontWeight.w600)),
                onTap: () => Navigator.pop(ctx, 'gallery'),
              ),
              ListTile(
                leading: const Icon(Icons.picture_as_pdf_rounded, color: Color(0xFFDC2626)),
                title: const Text('Pilih Berkas PDF (maks. 10 MB)', style: TextStyle(fontWeight: FontWeight.w600)),
                onTap: () => Navigator.pop(ctx, 'pdf'),
              ),
            ],
          ),
        ),
      ),
    );

    if (action == null) return;
    setState(() => _error = '');

    try {
      UploadPayload? payload;
      if (action == 'camera' || action == 'gallery') {
        final xFile = await _imagePicker.pickImage(
          source: action == 'camera' ? ImageSource.camera : ImageSource.gallery,
          maxWidth: 1200,
          maxHeight: 1200,
          imageQuality: 82,
        );
        if (xFile == null) return;
        final bytes = await xFile.readAsBytes();
        payload = UploadPayload(bytes: bytes, isPdf: false, fileName: xFile.name);
      } else if (action == 'pdf') {
        final file = await FilePicker.pickFile(
          type: FileType.custom,
          allowedExtensions: ['pdf'],
        );
        if (file == null) return;
        final len = await file.length();
        if (len != null && len > _maxPdfBytes) {
          setState(() => _error = 'Ukuran berkas PDF maksimal 10 MB.');
          return;
        }
        final bytes = await file.readAsBytes();
        if (bytes.lengthInBytes > _maxPdfBytes) {
          setState(() => _error = 'Ukuran berkas PDF maksimal 10 MB.');
          return;
        }
        payload = UploadPayload(bytes: bytes, isPdf: true, fileName: file.name);
      }

      if (payload != null && mounted) {
        setState(() {
          if (isFront) {
            _newFront = payload;
            _removeFront = false;
          } else {
            _newBack = payload;
            _removeBack = false;
          }
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() => _error = 'Gagal memilih berkas: $e');
      }
    }
  }

  Future<void> _submit() async {
    setState(() => _error = '');
    var ownerId = _ownerId;
    if (ownerId == '__new__') {
      final newName = _newMemberCtrl.text.trim();
      if (newName.isEmpty) {
        setState(() => _error = 'Isi dulu nama anggota keluarga yang baru.');
        return;
      }
      setState(() => _saving = true);
      try {
        final created = await widget.store.addMember(newName);
        ownerId = created.id;
      } catch (e) {
        setState(() {
          _saving = false;
          _error = 'Gagal menambah anggota keluarga: $e';
        });
        return;
      }
    }

    if (ownerId.isEmpty) {
      setState(() {
        _saving = false;
        _error = 'Pilih dulu pemilik dokumen (anggota keluarga).';
      });
      return;
    }

    final customName = _type == 'Lainnya' ? _customNameCtrl.text.trim() : '';
    if (_type == 'Lainnya' && customName.isEmpty) {
      setState(() {
        _saving = false;
        _error = 'Isi dulu nama dokumennya (misal: Sertifikat Kursus Bahasa Inggris).';
      });
      return;
    }

    if (!_lifetime && _expiresAt.isEmpty) {
      setState(() {
        _saving = false;
        _error = 'Isi tanggal habis, atau centang "Berlaku seumur hidup / tanpa tanggal habis".';
      });
      return;
    }

    setState(() => _saving = true);
    try {
      if (widget.initial != null) {
        await widget.store.updateDocument(
          widget.initial!.id,
          type: _type,
          customName: customName,
          number: _numberCtrl.text.trim(),
          ownerId: ownerId,
          category: _category,
          issuedAt: _issuedAt,
          expiresAt: _lifetime ? '' : _expiresAt,
          lifetime: _lifetime,
          location: _locationCtrl.text.trim(),
          notes: _notesCtrl.text.trim(),
          newFrontFile: _newFront,
          removeFront: _removeFront,
          newBackFile: _newBack,
          removeBack: _removeBack,
        );
        final updated = widget.store.documents.firstWhere(
          (d) => d.id == widget.initial!.id,
          orElse: () => widget.initial!,
        );
        if (mounted) widget.onSaved(updated);
      } else {
        final saved = await widget.store.addDocument(
          type: _type,
          customName: customName,
          number: _numberCtrl.text.trim(),
          ownerId: ownerId,
          category: _category,
          issuedAt: _issuedAt,
          expiresAt: _lifetime ? '' : _expiresAt,
          lifetime: _lifetime,
          location: _locationCtrl.text.trim(),
          notes: _notesCtrl.text.trim(),
          frontFile: _newFront,
          backFile: _newBack,
        );
        if (mounted) widget.onSaved(saved);
      }
    } catch (e) {
      if (mounted) {
        setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final types = _typesForCategory;
    final hasTypeInList = types.any((t) => t.id == _type);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _fieldLabel('Kategori'),
        DropdownButtonFormField<String>(
          initialValue: _category,
          decoration: _inputDeco(),
          isExpanded: true,
          items: kCategories
              .map((c) => DropdownMenuItem(
                    value: c.id,
                    child: Text('${c.label} — ${c.hint}', overflow: TextOverflow.ellipsis),
                  ))
              .toList(),
          onChanged: (val) {
            if (val == null) return;
            final first = kDocTypes.where((t) => t.category == val).firstOrNull;
            setState(() {
              _category = val;
              _type = first?.id ?? 'Lainnya';
            });
          },
        ),
        const SizedBox(height: 14),

        _fieldLabel('Jenis dokumen'),
        DropdownButtonFormField<String>(
          initialValue: hasTypeInList ? _type : 'Lainnya',
          decoration: _inputDeco(),
          isExpanded: true,
          items: [
            ...types.map((t) => DropdownMenuItem(value: t.id, child: Text(t.label))),
            if (!hasTypeInList)
              const DropdownMenuItem(value: 'Lainnya', child: Text('Lainnya — tulis sendiri')),
          ],
          onChanged: (val) {
            if (val == null) return;
            final t = kDocTypes.where((x) => x.id == val).firstOrNull;
            setState(() {
              _type = val;
              if (t != null) _category = t.category;
            });
          },
        ),

        if (_type == 'Lainnya') ...[
          const SizedBox(height: 14),
          _fieldLabel('Nama dokumen (tulis sendiri)'),
          TextField(
            controller: _customNameCtrl,
            decoration: _inputDeco(hint: 'Contoh: Sertifikat Kursus Bahasa Inggris'),
          ),
        ],

        const SizedBox(height: 14),
        _fieldLabel('Pemilik dokumen'),
        DropdownButtonFormField<String>(
          initialValue: (_ownerId == '__new__' || widget.store.members.any((m) => m.id == _ownerId))
              ? _ownerId
              : '',
          decoration: _inputDeco(),
          isExpanded: true,
          items: [
            const DropdownMenuItem(value: '', child: Text('— Pilih anggota keluarga —')),
            ...widget.store.members.map(
              (m) => DropdownMenuItem(
                value: m.id,
                child: Text(m.relation != null && m.relation!.isNotEmpty
                    ? '${m.name} (${m.relation})'
                    : m.name),
              ),
            ),
            const DropdownMenuItem(value: '__new__', child: Text('+ Anggota baru…')),
          ],
          onChanged: (val) {
            if (val != null) setState(() => _ownerId = val);
          },
        ),
        if (_ownerId == '__new__') ...[
          const SizedBox(height: 8),
          TextField(
            controller: _newMemberCtrl,
            decoration: _inputDeco(hint: 'Nama anggota baru'),
          ),
        ],

        const SizedBox(height: 14),
        _fieldLabel('Nomor dokumen (opsional)'),
        TextField(
          controller: _numberCtrl,
          decoration: _inputDeco(hint: 'Contoh: 3310xxxxxxxx4821'),
        ),
        const SizedBox(height: 4),
        const Text(
          'Nomor hanya tampil tersensor di daftar, bisa ditampilkan penuh di detail.',
          style: TextStyle(fontSize: 11, color: Color(0xFF64748B)),
        ),

        const SizedBox(height: 14),
        Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _fieldLabel('Tanggal terbit'),
                  _dateTile(
                    value: _issuedAt.isEmpty ? 'Pilih tanggal' : formatDate(_issuedAt),
                    hasValue: _issuedAt.isNotEmpty,
                    onTap: () => _pickDate(true),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _fieldLabel('Tanggal habis'),
                  _dateTile(
                    value: _lifetime
                        ? 'Seumur hidup'
                        : (_expiresAt.isEmpty ? 'Pilih tanggal' : formatDate(_expiresAt)),
                    hasValue: !_lifetime && _expiresAt.isNotEmpty,
                    disabled: _lifetime,
                    onTap: _lifetime ? null : () => _pickDate(false),
                  ),
                ],
              ),
            ),
          ],
        ),

        const SizedBox(height: 10),
        CheckboxListTile(
          value: _lifetime,
          onChanged: (v) => setState(() => _lifetime = v ?? false),
          contentPadding: EdgeInsets.zero,
          controlAffinity: ListTileControlAffinity.leading,
          activeColor: const Color(0xFF2563EB),
          title: const Text(
            'Berlaku seumur hidup / tanpa tanggal habis',
            style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Color(0xFF334155)),
          ),
        ),

        const SizedBox(height: 6),
        _fieldLabel('Lokasi fisik dokumen'),
        TextField(
          controller: _locationCtrl,
          decoration: _inputDeco(hint: 'Contoh: Lemari kamar, map hijau'),
        ),

        const SizedBox(height: 14),
        _fieldLabel('Catatan (opsional)'),
        TextField(
          controller: _notesCtrl,
          maxLines: 2,
          decoration: _inputDeco(hint: 'Contoh: Perpanjang di Satpas terdekat'),
        ),

        const SizedBox(height: 16),
        _AttachmentPicker(
          label: 'Berkas / Foto depan (Gambar atau PDF)',
          existingUrl: _removeFront ? '' : (widget.initial?.photoFront ?? ''),
          newPayload: _newFront,
          onPick: () => _pickAttachment(true),
          onClear: () => setState(() {
            _newFront = null;
            _removeFront = true;
          }),
        ),
        const SizedBox(height: 12),
        _AttachmentPicker(
          label: 'Berkas / Foto belakang (Gambar atau PDF, opsional)',
          existingUrl: _removeBack ? '' : (widget.initial?.photoBack ?? ''),
          newPayload: _newBack,
          onPick: () => _pickAttachment(false),
          onClear: () => setState(() {
            _newBack = null;
            _removeBack = true;
          }),
        ),

        if (_error.isNotEmpty) ...[
          const SizedBox(height: 14),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: const Color(0xFFFEF2F2),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: const Color(0xFFFECACA)),
            ),
            child: Text(
              _error,
              style: const TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w600,
                color: Color(0xFFB91C1C),
              ),
            ),
          ),
        ],

        const SizedBox(height: 18),
        Row(
          children: [
            Expanded(
              child: OutlinedButton(
                onPressed: _saving ? null : widget.onCancel,
                style: OutlinedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                ),
                child: const Text('Batal', style: TextStyle(fontWeight: FontWeight.w700)),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: FilledButton(
                onPressed: _saving ? null : _submit,
                style: FilledButton.styleFrom(
                  backgroundColor: const Color(0xFF2563EB),
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                ),
                child: Text(
                  _saving
                      ? 'Menyimpan…'
                      : (widget.initial != null ? 'Simpan perubahan' : 'Simpan dokumen'),
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _fieldLabel(String text) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 5),
      child: Text(
        text,
        style: const TextStyle(
          fontSize: 12,
          fontWeight: FontWeight.w700,
          color: Color(0xFF475569),
        ),
      ),
    );
  }

  InputDecoration _inputDeco({String? hint}) {
    return InputDecoration(
      hintText: hint,
      hintStyle: const TextStyle(color: Color(0xFF94A3B8), fontSize: 13),
      filled: true,
      fillColor: Colors.white,
      contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: Color(0xFFCBD5E1)),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: Color(0xFFCBD5E1)),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: Color(0xFF2563EB), width: 1.5),
      ),
    );
  }

  Widget _dateTile({
    required String value,
    required bool hasValue,
    bool disabled = false,
    VoidCallback? onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 13),
        decoration: BoxDecoration(
          color: disabled ? const Color(0xFFF1F5F9) : Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: const Color(0xFFCBD5E1)),
        ),
        child: Row(
          children: [
            Expanded(
              child: Text(
                value,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 13,
                  color: disabled || !hasValue ? const Color(0xFF94A3B8) : const Color(0xFF0F172A),
                ),
              ),
            ),
            const Icon(Icons.calendar_today_rounded, size: 16, color: Color(0xFF64748B)),
          ],
        ),
      ),
    );
  }
}

class _AttachmentPicker extends StatelessWidget {
  final String label;
  final String existingUrl;
  final UploadPayload? newPayload;
  final VoidCallback onPick;
  final VoidCallback onClear;

  const _AttachmentPicker({
    required this.label,
    required this.existingUrl,
    required this.newPayload,
    required this.onPick,
    required this.onClear,
  });

  @override
  Widget build(BuildContext context) {
    final hasFile = newPayload != null || existingUrl.isNotEmpty;
    final isPdf = newPayload != null ? newPayload!.isPdf : isPdfUrl(existingUrl);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Expanded(
              child: Text(
                label,
                style: const TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  color: Color(0xFF475569),
                ),
              ),
            ),
            if (hasFile)
              GestureDetector(
                onTap: onClear,
                child: const Text(
                  'Hapus berkas',
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFFDC2626),
                  ),
                ),
              ),
          ],
        ),
        const SizedBox(height: 6),
        InkWell(
          onTap: onPick,
          borderRadius: BorderRadius.circular(14),
          child: Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: const Color(0xFFF8FAFC),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: const Color(0xFFCBD5E1)),
            ),
            child: Row(
              children: [
                _previewThumb(hasFile, isPdf),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        hasFile
                            ? (newPayload?.fileName ?? (isPdf ? 'Berkas PDF terlampir' : 'Foto terlampir'))
                            : 'Ketuk untuk pilih foto atau berkas PDF',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: hasFile ? FontWeight.w700 : FontWeight.w500,
                          color: hasFile ? const Color(0xFF334155) : const Color(0xFF64748B),
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        hasFile ? 'Ketuk untuk ganti foto atau PDF' : 'Kamera, Galeri, atau PDF maks. 10 MB',
                        style: const TextStyle(fontSize: 11, color: Color(0xFF64748B)),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _previewThumb(bool hasFile, bool isPdf) {
    if (!hasFile) {
      return Container(
        width: 54,
        height: 54,
        decoration: BoxDecoration(
          color: const Color(0xFFE2E8F0),
          borderRadius: BorderRadius.circular(10),
        ),
        child: const Icon(Icons.upload_file_rounded, color: Color(0xFF64748B)),
      );
    }
    if (isPdf) {
      return Container(
        width: 54,
        height: 54,
        decoration: BoxDecoration(
          color: const Color(0xFFFEE2E2),
          borderRadius: BorderRadius.circular(10),
        ),
        child: const Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text('📄', style: TextStyle(fontSize: 18, height: 1.1)),
            Text(
              'PDF',
              style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: Color(0xFFB91C1C)),
            ),
          ],
        ),
      );
    }
    if (newPayload != null) {
      return ClipRRect(
        borderRadius: BorderRadius.circular(10),
        child: Image.memory(newPayload!.bytes, width: 54, height: 54, fit: BoxFit.cover),
      );
    }
    return ClipRRect(
      borderRadius: BorderRadius.circular(10),
      child: Image.network(existingUrl, width: 54, height: 54, fit: BoxFit.cover),
    );
  }
}
