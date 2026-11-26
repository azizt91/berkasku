import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'models/types.dart';
import 'screens/auth_screen.dart';
import 'screens/home_screen.dart';
import 'screens/profile_screen.dart';
import 'screens/reminders_screen.dart';
import 'screens/search_screen.dart';
import 'services/fcm_service.dart';
import 'services/notification_service.dart';
import 'services/store.dart';
import 'utils/doc_utils.dart';
import 'widgets/doc_detail_sheet.dart';
import 'widgets/doc_form_sheet.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Supabase.initialize(
    url: kSupabaseUrl,
    publishableKey: kSupabaseAnonKey,
  );
  await NotificationService.instance.init();
  await FcmService.instance.init();
  runApp(const BerkasKuApp());
}

class BerkasKuApp extends StatefulWidget {
  const BerkasKuApp({super.key});

  @override
  State<BerkasKuApp> createState() => _BerkasKuAppState();
}

class _BerkasKuAppState extends State<BerkasKuApp> {
  late final BerkasStore _store;

  @override
  void initState() {
    super.initState();
    _store = BerkasStore();
  }

  @override
  void dispose() {
    _store.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'BerkasKu',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(
          seedColor: const Color(0xFF2563EB),
          surface: const Color(0xFFF1F5F9),
        ),
        scaffoldBackgroundColor: const Color(0xFFF1F5F9),
        fontFamily: 'sans-serif',
      ),
      home: AnimatedBuilder(
        animation: _store,
        builder: (context, _) {
          if (!_store.authReady) {
            return const Scaffold(
              body: Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    CircularProgressIndicator(),
                    SizedBox(height: 12),
                    Text(
                      'Memuat BerkasKu…',
                      style: TextStyle(fontWeight: FontWeight.w600, color: Color(0xFF64748B)),
                    ),
                  ],
                ),
              ),
            );
          }

          if (_store.user == null) {
            return AuthScreen(store: _store);
          }

          return _MainShell(store: _store);
        },
      ),
    );
  }
}

class _MainShell extends StatefulWidget {
  final BerkasStore store;

  const _MainShell({required this.store});

  @override
  State<_MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<_MainShell> {
  int _tabIndex = 0; // 0: Beranda, 1: Cari, 2: Pengingat, 3: Profil
  String _searchCategory = 'Semua';
  String _searchOwner = 'Semua';

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (widget.store.passwordRecoveryMode) {
        _showRecoveryDialog();
      }
    });
  }

  @override
  void didUpdateWidget(covariant _MainShell oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.store.passwordRecoveryMode) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _showRecoveryDialog());
    }
  }

  void _showRecoveryDialog() {
    final newPassCtrl = TextEditingController();
    final confirmCtrl = TextEditingController();
    String err = '';
    bool busy = false;

    showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlgState) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
          title: const Text('Buat Password Baru', style: TextStyle(fontWeight: FontWeight.w800)),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                'Masukkan password baru untuk akun ${widget.store.user?.email ?? ""}.',
                style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: newPassCtrl,
                obscureText: true,
                decoration: const InputDecoration(
                  hintText: 'Password baru (min. 6 karakter)',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: confirmCtrl,
                obscureText: true,
                decoration: const InputDecoration(
                  hintText: 'Ulangi password baru',
                  border: OutlineInputBorder(),
                ),
              ),
              if (err.isNotEmpty) ...[
                const SizedBox(height: 8),
                Text(err, style: const TextStyle(fontSize: 12, color: Color(0xFFDC2626))),
              ],
            ],
          ),
          actions: [
            TextButton(
              onPressed: () {
                widget.store.clearPasswordRecoveryMode();
                Navigator.pop(ctx);
              },
              child: const Text('Tutup'),
            ),
            FilledButton(
              onPressed: busy
                  ? null
                  : () async {
                      if (newPassCtrl.text.length < 6) {
                        setDlgState(() => err = 'Password baru minimal 6 karakter.');
                        return;
                      }
                      if (newPassCtrl.text != confirmCtrl.text) {
                        setDlgState(() => err = 'Konfirmasi password tidak cocok.');
                        return;
                      }
                      setDlgState(() => busy = true);
                      final resErr = await widget.store.updatePassword(newPassCtrl.text);
                      if (!ctx.mounted) return;
                      if (resErr != null) {
                        setDlgState(() {
                          busy = false;
                          err = resErr;
                        });
                      } else {
                        widget.store.clearPasswordRecoveryMode();
                        Navigator.pop(ctx);
                      }
                    },
              child: Text(busy ? 'Menyimpan…' : 'Simpan Password'),
            ),
          ],
        ),
      ),
    );
  }

  void _openFormModal({BerkasDocument? initial}) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => Padding(
        padding: EdgeInsets.only(bottom: MediaQuery.of(ctx).viewInsets.bottom),
        child: DraggableScrollableSheet(
          expand: false,
          initialChildSize: 0.9,
          maxChildSize: 0.96,
          minChildSize: 0.5,
          builder: (_, scrollCtrl) => Container(
            decoration: const BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
            ),
            child: ListView(
              controller: scrollCtrl,
              padding: const EdgeInsets.fromLTRB(20, 14, 20, 28),
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Text(
                        initial != null ? 'Ubah — ${docDisplayName(initial)}' : 'Tambah dokumen',
                        style: const TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w800,
                          color: Color(0xFF0F172A),
                        ),
                      ),
                    ),
                    IconButton(
                      onPressed: () => Navigator.pop(ctx),
                      icon: const Icon(Icons.close_rounded),
                      style: IconButton.styleFrom(backgroundColor: const Color(0xFFF1F5F9)),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                DocFormSheet(
                  store: widget.store,
                  initial: initial,
                  onCancel: () => Navigator.pop(ctx),
                  onSaved: (saved) {
                    Navigator.pop(ctx);
                    if (initial == null) {
                      _openDocDetail(saved);
                    }
                  },
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  void _openDocDetail(BerkasDocument doc) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => AnimatedBuilder(
        animation: widget.store,
        builder: (_, child) {
          final latest = widget.store.documents
              .where((d) => d.id == doc.id)
              .firstOrNull ??
              doc;
          return DocDetailSheet(
            doc: latest,
            store: widget.store,
            onEdit: () {
              Navigator.pop(ctx);
              _openFormModal(initial: latest);
            },
            onDelete: () {
              Navigator.pop(ctx);
              widget.store.deleteDocument(latest.id);
            },
          );
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final urgentCount = widget.store.documents.where((d) {
      final s = docStatus(d);
      return s == DocStatus.expired || s == DocStatus.urgent;
    }).length;

    final body = switch (_tabIndex) {
      0 => HomeScreen(
          store: widget.store,
          onOpenAdd: () => _openFormModal(),
          onGoReminders: () => setState(() => _tabIndex = 2),
          onGoSearch: (cat) => setState(() {
            _searchCategory = cat ?? 'Semua';
            _searchOwner = 'Semua';
            _tabIndex = 1;
          }),
          onOpenDoc: _openDocDetail,
        ),
      1 => SearchScreen(
          store: widget.store,
          initialCategory: _searchCategory,
          initialOwner: _searchOwner,
          onOpenDoc: _openDocDetail,
        ),
      2 => RemindersScreen(
          store: widget.store,
          onOpenDoc: _openDocDetail,
        ),
      _ => ProfileScreen(
          store: widget.store,
          onOpenMemberDocs: (ownerId) => setState(() {
            _searchCategory = 'Semua';
            _searchOwner = ownerId;
            _tabIndex = 1;
          }),
        ),
    };

    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: Stack(
          children: [
            body,
            Positioned(
              left: 16,
              right: 16,
              bottom: 16 + MediaQuery.of(context).padding.bottom,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(color: const Color(0xFFE2E8F0)),
                  boxShadow: [
                    BoxShadow(
                      color: const Color(0xFF0F172A).withValues(alpha: 0.1),
                      blurRadius: 18,
                      offset: const Offset(0, 6),
                    ),
                  ],
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    _navBtn(
                      icon: _tabIndex == 0 ? Icons.home_rounded : Icons.home_outlined,
                      active: _tabIndex == 0,
                      onTap: () => setState(() => _tabIndex = 0),
                      tooltip: 'Beranda',
                    ),
                    _navBtn(
                      icon: Icons.search_rounded,
                      active: _tabIndex == 1,
                      onTap: () => setState(() => _tabIndex = 1),
                      tooltip: 'Cari',
                    ),
                    GestureDetector(
                      onTap: () => _openFormModal(),
                      child: Container(
                        width: 48,
                        height: 48,
                        decoration: BoxDecoration(
                          color: const Color(0xFF2563EB),
                          shape: BoxShape.circle,
                          boxShadow: [
                            BoxShadow(
                              color: const Color(0xFF2563EB).withValues(alpha: 0.38),
                              blurRadius: 12,
                              offset: const Offset(0, 4),
                            ),
                          ],
                        ),
                        child: const Icon(Icons.add_rounded, color: Colors.white, size: 28),
                      ),
                    ),
                    Stack(
                      clipBehavior: Clip.none,
                      children: [
                        _navBtn(
                          icon: _tabIndex == 2
                              ? Icons.notifications_rounded
                              : Icons.notifications_outlined,
                          active: _tabIndex == 2,
                          onTap: () => setState(() => _tabIndex = 2),
                          tooltip: 'Pengingat',
                        ),
                        if (urgentCount > 0)
                          Positioned(
                            right: 3,
                            top: 3,
                            child: IgnorePointer(
                              child: Container(
                                padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                                decoration: const BoxDecoration(
                                  color: Color(0xFFDC2626),
                                  shape: BoxShape.circle,
                                ),
                                child: Text(
                                  urgentCount > 9 ? '9+' : '$urgentCount',
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 10,
                                    fontWeight: FontWeight.w800,
                                  ),
                                ),
                              ),
                            ),
                          ),
                      ],
                    ),
                    _navBtn(
                      icon: _tabIndex == 3 ? Icons.person_rounded : Icons.person_outline_rounded,
                      active: _tabIndex == 3,
                      onTap: () => setState(() => _tabIndex = 3),
                      tooltip: 'Profil',
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _navBtn({
    required IconData icon,
    required bool active,
    required VoidCallback onTap,
    required String tooltip,
  }) {
    return IconButton(
      tooltip: tooltip,
      onPressed: onTap,
      icon: Icon(icon, size: 26),
      style: IconButton.styleFrom(
        backgroundColor: active ? const Color(0xFFEFF6FF) : Colors.transparent,
        foregroundColor: active ? const Color(0xFF2563EB) : const Color(0xFF94A3B8),
        fixedSize: const Size(44, 44),
      ),
    );
  }
}
