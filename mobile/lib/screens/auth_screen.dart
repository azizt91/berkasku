import 'package:flutter/material.dart';

import '../services/store.dart';

enum _AuthMode { login, register, forgot }

class AuthScreen extends StatefulWidget {
  final BerkasStore store;

  const AuthScreen({super.key, required this.store});

  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  _AuthMode _mode = _AuthMode.login;
  final _nameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _passCtrl = TextEditingController();
  final _confirmCtrl = TextEditingController();

  bool _showPass = false;
  bool _showConfirm = false;
  String _error = '';
  String _info = '';
  bool _busy = false;

  @override
  void dispose() {
    _nameCtrl.dispose();
    _emailCtrl.dispose();
    _passCtrl.dispose();
    _confirmCtrl.dispose();
    super.dispose();
  }

  void _switchMode(_AuthMode next) {
    setState(() {
      _mode = next;
      _error = '';
      _info = '';
    });
  }

  Future<void> _submit() async {
    setState(() {
      _error = '';
      _info = '';
    });

    final email = _emailCtrl.text.trim();
    if (email.isEmpty) {
      setState(() => _error = 'Isi dulu alamat email Anda.');
      return;
    }

    if (_mode == _AuthMode.forgot) {
      setState(() => _busy = true);
      try {
        final err = await widget.store.resetPasswordForEmail(email);
        if (!mounted) return;
        if (err != null) {
          setState(() => _error = err);
        } else {
          setState(
            () => _info =
                'Tautan reset password telah dikirim ke email Anda. Cek kotak masuk atau folder Spam.',
          );
        }
      } finally {
        if (mounted) setState(() => _busy = false);
      }
      return;
    }

    final pass = _passCtrl.text;
    if (pass.isEmpty) {
      setState(() => _error = 'Isi dulu password Anda.');
      return;
    }
    if (pass.length < 6) {
      setState(() => _error = 'Password minimal 6 karakter.');
      return;
    }
    if (_mode == _AuthMode.register && pass != _confirmCtrl.text) {
      setState(() => _error = 'Konfirmasi password tidak cocok. Periksa kembali.');
      return;
    }

    setState(() => _busy = true);
    try {
      if (_mode == _AuthMode.login) {
        final err = await widget.store.signIn(email, pass);
        if (mounted && err != null) setState(() => _error = err);
      } else {
        final res = await widget.store.signUp(
          email,
          pass,
          fullName: _nameCtrl.text.trim(),
        );
        if (!mounted) return;
        if (res.error != null) {
          setState(() => _error = res.error!);
        } else if (res.needsConfirmation) {
          setState(() {
            _info =
                'Pendaftaran berhasil! Cek email Anda untuk konfirmasi, lalu masuk dengan email dan password tadi.';
            _mode = _AuthMode.login;
          });
        }
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF1F5F9),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(16, 28, 16, 32),
          child: Column(
            children: [
              Container(
                width: 66,
                height: 66,
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    colors: [Color(0xFF2563EB), Color(0xFF4338CA)],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                  borderRadius: BorderRadius.circular(22),
                  boxShadow: [
                    BoxShadow(
                      color: const Color(0xFF2563EB).withValues(alpha: 0.25),
                      blurRadius: 14,
                      offset: const Offset(0, 6),
                    ),
                  ],
                ),
                child: const Center(child: Text('🗂️', style: TextStyle(fontSize: 32))),
              ),
              const SizedBox(height: 12),
              const Text(
                'BerkasKu',
                style: TextStyle(
                  fontSize: 28,
                  fontWeight: FontWeight.w800,
                  color: Color(0xFF0F172A),
                ),
              ),
              const SizedBox(height: 4),
              const Text(
                'Brankas digital dokumen keluarga & pengingat masa berlaku',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 13, color: Color(0xFF64748B)),
              ),
              const SizedBox(height: 18),

              // 3 Feature trust badges
              Row(
                children: [
                  _trustCard('📄', 'Foto & PDF', 'Simpan & bagikan'),
                  const SizedBox(width: 8),
                  _trustCard('⏰', 'Pengingat', 'SIM, STNK, Paspor'),
                  const SizedBox(width: 8),
                  _trustCard('🔒', 'Privasi Aman', 'Khusus akun Anda'),
                ],
              ),
              const SizedBox(height: 18),

              // Card
              Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(24),
                  border: Border.all(color: const Color(0xFFE2E8F0)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (_mode != _AuthMode.forgot)
                      Container(
                        padding: const EdgeInsets.all(4),
                        decoration: BoxDecoration(
                          color: const Color(0xFFF1F5F9),
                          borderRadius: BorderRadius.circular(14),
                        ),
                        child: Row(
                          children: [
                            _tabBtn('Masuk', _mode == _AuthMode.login, () => _switchMode(_AuthMode.login)),
                            _tabBtn(
                              'Daftar Akun Baru',
                              _mode == _AuthMode.register,
                              () => _switchMode(_AuthMode.register),
                            ),
                          ],
                        ),
                      )
                    else ...[
                      const Text(
                        'Lupa Password',
                        style: TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w800,
                          color: Color(0xFF0F172A),
                        ),
                      ),
                      const SizedBox(height: 2),
                      const Text(
                        'Masukkan email akun Anda untuk menerima link reset password.',
                        style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                      ),
                    ],
                    const SizedBox(height: 16),

                    if (_mode == _AuthMode.register) ...[
                      const Text(
                        'Nama Anda (opsional)',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFF475569),
                        ),
                      ),
                      const SizedBox(height: 5),
                      TextField(
                        controller: _nameCtrl,
                        decoration: _deco('Otomatis jadi anggota keluarga pertama'),
                      ),
                      const SizedBox(height: 14),
                    ],

                    const Text(
                      'Alamat Email',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: Color(0xFF475569),
                      ),
                    ),
                    const SizedBox(height: 5),
                    TextField(
                      controller: _emailCtrl,
                      keyboardType: TextInputType.emailAddress,
                      decoration: _deco('nama@email.com'),
                    ),

                    if (_mode != _AuthMode.forgot) ...[
                      const SizedBox(height: 14),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          const Text(
                            'Password',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: Color(0xFF475569),
                            ),
                          ),
                          if (_mode == _AuthMode.login)
                            GestureDetector(
                              onTap: () => _switchMode(_AuthMode.forgot),
                              child: const Text(
                                'Lupa password?',
                                style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w700,
                                  color: Color(0xFF2563EB),
                                ),
                              ),
                            ),
                        ],
                      ),
                      const SizedBox(height: 5),
                      TextField(
                        controller: _passCtrl,
                        obscureText: !_showPass,
                        decoration: _deco('Minimal 6 karakter').copyWith(
                          suffixIcon: TextButton(
                            onPressed: () => setState(() => _showPass = !_showPass),
                            child: Text(
                              _showPass ? 'Tutup' : 'Lihat',
                              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                            ),
                          ),
                        ),
                      ),
                    ],

                    if (_mode == _AuthMode.register) ...[
                      const SizedBox(height: 14),
                      const Text(
                        'Ulangi Password',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFF475569),
                        ),
                      ),
                      const SizedBox(height: 5),
                      TextField(
                        controller: _confirmCtrl,
                        obscureText: !_showConfirm,
                        decoration: _deco('Ketik ulang password di atas').copyWith(
                          suffixIcon: TextButton(
                            onPressed: () => setState(() => _showConfirm = !_showConfirm),
                            child: Text(
                              _showConfirm ? 'Tutup' : 'Lihat',
                              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                            ),
                          ),
                        ),
                      ),
                    ],

                    if (_error.isNotEmpty) ...[
                      const SizedBox(height: 14),
                      Container(
                        padding: const EdgeInsets.all(11),
                        decoration: BoxDecoration(
                          color: const Color(0xFFFEF2F2),
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: const Color(0xFFFECACA)),
                        ),
                        child: Text(
                          '⚠️ $_error',
                          style: const TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: Color(0xFFB91C1C),
                          ),
                        ),
                      ),
                    ],

                    if (_info.isNotEmpty) ...[
                      const SizedBox(height: 14),
                      Container(
                        padding: const EdgeInsets.all(11),
                        decoration: BoxDecoration(
                          color: const Color(0xFFECFDF5),
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: const Color(0xFFA7F3D0)),
                        ),
                        child: Text(
                          '✓ $_info',
                          style: const TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: Color(0xFF047857),
                          ),
                        ),
                      ),
                    ],

                    const SizedBox(height: 16),
                    FilledButton(
                      onPressed: _busy ? null : _submit,
                      style: FilledButton.styleFrom(
                        backgroundColor: const Color(0xFF2563EB),
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                      ),
                      child: Text(
                        _busy
                            ? 'Memproses…'
                            : switch (_mode) {
                                _AuthMode.login => 'Masuk ke BerkasKu',
                                _AuthMode.register => 'Buat Akun Sekarang',
                                _AuthMode.forgot => 'Kirim Link Reset Password',
                              },
                        style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14),
                      ),
                    ),

                    if (_mode == _AuthMode.forgot) ...[
                      const SizedBox(height: 10),
                      OutlinedButton(
                        onPressed: () => _switchMode(_AuthMode.login),
                        style: OutlinedButton.styleFrom(
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                        ),
                        child: const Text(
                          '← Kembali ke halaman Masuk',
                          style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 18),
              const Text(
                'BerkasKu v1.0 · Dilindungi Row-Level Security (RLS)\nHanya akun Anda yang dapat mengakses dokumen & berkas Anda.',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 11, color: Color(0xFF94A3B8)),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _trustCard(String emoji, String title, String sub) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 6),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: const Color(0xFFE2E8F0)),
        ),
        child: Column(
          children: [
            Text(emoji, style: const TextStyle(fontSize: 18)),
            const SizedBox(height: 3),
            Text(
              title,
              style: const TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w800,
                color: Color(0xFF1E293B),
              ),
            ),
            Text(
              sub,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 10, color: Color(0xFF64748B)),
            ),
          ],
        ),
      ),
    );
  }

  Widget _tabBtn(String title, bool active, VoidCallback onTap) {
    return Expanded(
      child: GestureDetector(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 9),
          decoration: BoxDecoration(
            color: active ? Colors.white : Colors.transparent,
            borderRadius: BorderRadius.circular(11),
            boxShadow: active
                ? [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: 0.06),
                      blurRadius: 4,
                      offset: const Offset(0, 1),
                    ),
                  ]
                : null,
          ),
          child: Text(
            title,
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w800,
              color: active ? const Color(0xFF2563EB) : const Color(0xFF475569),
            ),
          ),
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
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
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
}
