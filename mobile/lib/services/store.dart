import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../models/types.dart';
import 'fcm_service.dart';
import 'notification_service.dart';

const String kSupabaseUrl = String.fromEnvironment(
  'SUPABASE_URL',
  defaultValue: 'https://agaqnsqumwicuzjokdhz.supabase.co',
);

const String kSupabaseAnonKey = String.fromEnvironment(
  'SUPABASE_ANON_KEY',
  defaultValue:
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFnYXFuc3F1bXdpY3V6am9rZGh6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU0MjY1NzksImV4cCI6MjExMTAwMjU3OX0.SKSzamTRZlTx57w3Vtf7melYoh-joFRNgt7RfB3gp9U',
);

const String _bucket = 'berkas';
const int _signedUrlTtlSeconds = 60 * 60 * 24 * 7; // 7 hari

class UploadPayload {
  final Uint8List bytes;
  final bool isPdf;
  final String fileName;

  const UploadPayload({
    required this.bytes,
    required this.isPdf,
    required this.fileName,
  });
}

class _DocPaths {
  final String? front;
  final String? back;
  const _DocPaths({this.front, this.back});
}

class BerkasStore extends ChangeNotifier {
  final SupabaseClient _sb = Supabase.instance.client;
  StreamSubscription<AuthState>? _authSub;

  bool authReady = false;
  bool ready = false;
  User? user;
  bool passwordRecoveryMode = false;

  List<BerkasDocument> documents = [];
  List<Member> members = [];
  AppSettings settings = AppSettings.defaults;

  final Map<String, _DocPaths> _photoPaths = {};
  String? _lastLoadedUserId;

  BerkasStore() {
    _initAuth();
  }

  void _initAuth() {
    final session = _sb.auth.currentSession;
    user = session?.user;
    authReady = true;
    if (user != null) {
      unawaited(loadAll(user!.id));
    } else {
      ready = true;
    }

    _authSub = _sb.auth.onAuthStateChange.listen((data) {
      if (data.event == AuthChangeEvent.passwordRecovery) {
        passwordRecoveryMode = true;
      }
      final nextUser = data.session?.user;
      user = nextUser;
      authReady = true;
      if (nextUser != null) {
        unawaited(loadAll(nextUser.id));
      } else {
        _resetLocal();
        ready = true;
        notifyListeners();
      }
    });
  }

  @override
  void dispose() {
    _authSub?.cancel();
    super.dispose();
  }

  void _resetLocal() {
    documents = [];
    members = [];
    settings = AppSettings.defaults;
    _photoPaths.clear();
    _lastLoadedUserId = null;
  }

  void clearPasswordRecoveryMode() {
    passwordRecoveryMode = false;
    notifyListeners();
  }

  String memberName(String ownerId) {
    return members.where((m) => m.id == ownerId).map((m) => m.name).firstOrNull ?? '—';
  }

  Future<String> _signedUrlFor(String? path) async {
    if (path == null || path.isEmpty) return '';
    if (path.startsWith('http') || path.startsWith('data:')) return path;
    try {
      return await _sb.storage.from(_bucket).createSignedUrl(path, _signedUrlTtlSeconds);
    } catch (_) {
      return '';
    }
  }

  Future<String> _uploadFile(
    String userId,
    String docId,
    String side,
    UploadPayload payload,
  ) async {
    final ext = payload.isPdf ? 'pdf' : 'jpg';
    final contentType = payload.isPdf ? 'application/pdf' : 'image/jpeg';
    final path = '$userId/$docId/$side.$ext';
    await _sb.storage.from(_bucket).uploadBinary(
          path,
          payload.bytes,
          fileOptions: FileOptions(contentType: contentType, upsert: true),
        );
    return path;
  }

  Future<void> loadAll(String userId, {bool force = false}) async {
    if (!force && _lastLoadedUserId == userId) return;
    _lastLoadedUserId = userId;
    try {
      final results = await Future.wait([
        _sb.from('members').select('*').eq('user_id', userId).order('created_at', ascending: true),
        _sb
            .from('documents')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', ascending: false),
        _sb.from('settings').select('*').eq('user_id', userId).maybeSingle(),
      ]);

      final memberRows = (results[0] as List<dynamic>).cast<Map<String, dynamic>>();
      final docRows = (results[1] as List<dynamic>).cast<Map<String, dynamic>>();
      final settingsRow = results[2] as Map<String, dynamic>?;

      members = memberRows.map(Member.fromRow).toList();
      settings = _rowToSettings(settingsRow);

      _photoPaths.clear();
      final mappedDocs = await Future.wait(docRows.map((row) async {
        final rawFront = row['photo_front_url'] as String?;
        final rawBack = row['photo_back_url'] as String?;
        final frontPath = (rawFront != null && !rawFront.startsWith('http')) ? rawFront : null;
        final backPath = (rawBack != null && !rawBack.startsWith('http')) ? rawBack : null;
        final urls = await Future.wait([_signedUrlFor(rawFront), _signedUrlFor(rawBack)]);
        final id = row['id'] as String;
        _photoPaths[id] = _DocPaths(front: frontPath, back: backPath);
        return BerkasDocument(
          id: id,
          type: (row['type'] as String?) ?? 'Lainnya',
          customName: (row['custom_name'] as String?) ?? '',
          number: (row['number'] as String?) ?? '',
          ownerId: (row['owner_id'] as String?) ?? '',
          category: (row['category'] as String?) ?? 'Lainnya',
          issuedAt: (row['issued_at'] as String?) ?? '',
          expiresAt: (row['expires_at'] as String?) ?? '',
          lifetime: (row['lifetime'] as bool?) ?? false,
          location: (row['location'] as String?) ?? '',
          notes: (row['notes'] as String?) ?? '',
          photoFront: urls[0],
          photoBack: urls[1],
          createdAt: (row['created_at'] as String?) ?? '',
          updatedAt: (row['updated_at'] as String?) ?? '',
        );
      }));

      documents = mappedDocs;
      unawaited(FcmService.instance.syncTokenForUser(userId));
      unawaited(
        NotificationService.instance.syncReminders(
          userId: userId,
          documents: documents,
          members: members,
          settings: settings,
        ),
      );
    } catch (e) {
      debugPrint('Gagal memuat data BerkasKu: $e');
    } finally {
      ready = true;
      notifyListeners();
    }
  }

  AppSettings _rowToSettings(Map<String, dynamic>? row) {
    if (row == null) return AppSettings.defaults;
    final rawDays = row['reminder_days'];
    final days = rawDays is List
        ? rawDays.map((e) => (e as num).toInt()).toList()
        : kDefaultReminderDays;
    return AppSettings(
      autoReminder: (row['auto_reminder'] as bool?) ?? true,
      reminderTime: (row['reminder_time'] as String?) ?? '07:00',
      reminderDays: days,
    );
  }

  String _translateAuthError(String message) {
    final m = message.toLowerCase();
    if (m.contains('invalid login credentials')) {
      return 'Email atau password salah. Periksa lagi, lalu coba masuk.';
    }
    if (m.contains('email not confirmed')) {
      return 'Email belum dikonfirmasi. Cek kotak masuk Anda, lalu masuk.';
    }
    if (m.contains('user already registered')) {
      return 'Email ini sudah terdaftar. Silakan masuk dengan password Anda.';
    }
    if (m.contains('password should be at least')) {
      return 'Password minimal 6 karakter.';
    }
    if (m.contains('unable to validate email address')) {
      return 'Alamat email tidak valid.';
    }
    return message;
  }

  Future<String?> signIn(String email, String password) async {
    try {
      await _sb.auth.signInWithPassword(email: email.trim(), password: password);
      return null;
    } on AuthException catch (e) {
      return _translateAuthError(e.message);
    } catch (e) {
      return e.toString();
    }
  }

  Future<({String? error, bool needsConfirmation})> signUp(
    String email,
    String password, {
    String? fullName,
  }) async {
    try {
      final cleanName = fullName?.trim() ?? '';
      final res = await _sb.auth.signUp(
        email: email.trim(),
        password: password,
        data: cleanName.isNotEmpty ? {'full_name': cleanName} : null,
      );
      if (res.session == null) {
        return (error: null, needsConfirmation: true);
      }
      if (cleanName.isNotEmpty && res.user != null) {
        try {
          await _sb.from('members').insert({
            'user_id': res.user!.id,
            'name': cleanName,
            'relation': 'Saya',
          });
          await loadAll(res.user!.id, force: true);
        } catch (_) {}
      }
      return (error: null, needsConfirmation: false);
    } on AuthException catch (e) {
      return (error: _translateAuthError(e.message), needsConfirmation: false);
    } catch (e) {
      return (error: e.toString(), needsConfirmation: false);
    }
  }

  Future<String?> resetPasswordForEmail(String email) async {
    try {
      await _sb.auth.resetPasswordForEmail(email.trim());
      return null;
    } on AuthException catch (e) {
      return _translateAuthError(e.message);
    } catch (e) {
      return e.toString();
    }
  }

  Future<String?> updatePassword(String newPassword) async {
    try {
      await _sb.auth.updateUser(UserAttributes(password: newPassword));
      return null;
    } on AuthException catch (e) {
      return _translateAuthError(e.message);
    } catch (e) {
      return e.toString();
    }
  }

  Future<void> signOut() async {
    final uid = user?.id ?? _sb.auth.currentUser?.id;
    if (uid != null) {
      await FcmService.instance.removeTokenForUser(uid);
    }
    await _sb.auth.signOut();
    _resetLocal();
    ready = true;
    notifyListeners();
  }

  User _requireUser() {
    final u = user ?? _sb.auth.currentUser;
    if (u == null) throw Exception('Anda belum masuk. Silakan masuk dulu.');
    return u;
  }

  Future<Member> addMember(String name, [String? relation]) async {
    final u = _requireUser();
    final cleanName = name.trim();
    final cleanRel = relation?.trim();
    final row = await _sb
        .from('members')
        .insert({
          'user_id': u.id,
          'name': cleanName,
          'relation': (cleanRel != null && cleanRel.isNotEmpty) ? cleanRel : null,
        })
        .select('id, name, relation')
        .single();
    final m = Member.fromRow(row);
    members = [...members, m];
    notifyListeners();
    return m;
  }

  Future<void> updateMember(String id, String name, [String? relation]) async {
    _requireUser();
    final cleanName = name.trim();
    final cleanRel = relation?.trim();
    await _sb.from('members').update({
      'name': cleanName,
      'relation': (cleanRel != null && cleanRel.isNotEmpty) ? cleanRel : null,
      'updated_at': DateTime.now().toUtc().toIso8601String(),
    }).eq('id', id);
    members = members
        .map((m) => m.id == id
            ? Member(
                id: id,
                name: cleanName,
                relation: (cleanRel != null && cleanRel.isNotEmpty) ? cleanRel : null,
              )
            : m)
        .toList();
    notifyListeners();
  }

  Future<void> deleteMember(String id) async {
    _requireUser();
    await _sb.from('members').delete().eq('id', id);
    members = members.where((m) => m.id != id).toList();
    documents = documents.map((d) => d.ownerId == id ? d.copyWith(ownerId: '') : d).toList();
    notifyListeners();
  }

  Future<BerkasDocument> addDocument({
    required String type,
    required String customName,
    required String number,
    required String ownerId,
    required String category,
    required String issuedAt,
    required String expiresAt,
    required bool lifetime,
    required String location,
    required String notes,
    UploadPayload? frontFile,
    UploadPayload? backFile,
  }) async {
    final u = _requireUser();
    final inserted = await _sb
        .from('documents')
        .insert({
          'user_id': u.id,
          'type': type,
          'custom_name': customName.isNotEmpty ? customName : null,
          'number': number.isNotEmpty ? number : null,
          'owner_id': ownerId.isNotEmpty ? ownerId : null,
          'category': category,
          'issued_at': issuedAt.isNotEmpty ? issuedAt : null,
          'expires_at': lifetime || expiresAt.isEmpty ? null : expiresAt,
          'lifetime': lifetime,
          'location': location.isNotEmpty ? location : null,
          'notes': notes.isNotEmpty ? notes : null,
        })
        .select('id, created_at, updated_at')
        .single();

    final id = inserted['id'] as String;
    String? frontPath;
    String? backPath;

    if (frontFile != null) {
      frontPath = await _uploadFile(u.id, id, 'depan', frontFile);
    }
    if (backFile != null) {
      backPath = await _uploadFile(u.id, id, 'belakang', backFile);
    }

    if (frontPath != null || backPath != null) {
      await _sb.from('documents').update({
        'photo_front_url': frontPath,
        'photo_back_url': backPath,
        'updated_at': DateTime.now().toUtc().toIso8601String(),
      }).eq('id', id);
    }

    final displayFront = frontPath != null ? await _signedUrlFor(frontPath) : '';
    final displayBack = backPath != null ? await _signedUrlFor(backPath) : '';
    _photoPaths[id] = _DocPaths(front: frontPath, back: backPath);

    final full = BerkasDocument(
      id: id,
      type: type,
      customName: customName,
      number: number,
      ownerId: ownerId,
      category: category,
      issuedAt: issuedAt,
      expiresAt: lifetime ? '' : expiresAt,
      lifetime: lifetime,
      location: location,
      notes: notes,
      photoFront: displayFront,
      photoBack: displayBack,
      createdAt: (inserted['created_at'] as String?) ?? '',
      updatedAt: (inserted['updated_at'] as String?) ?? '',
    );

    documents = [full, ...documents];
    notifyListeners();
    _resyncNotifications();
    return full;
  }

  Future<void> updateDocument(
    String id, {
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
    UploadPayload? newFrontFile,
    bool removeFront = false,
    UploadPayload? newBackFile,
    bool removeBack = false,
  }) async {
    final u = _requireUser();
    final oldPaths = _photoPaths[id] ?? const _DocPaths();

    String? nextFrontPath = oldPaths.front;
    String? nextBackPath = oldPaths.back;
    final toDelete = <String>[];

    if (removeFront) {
      if (oldPaths.front != null) toDelete.add(oldPaths.front!);
      nextFrontPath = null;
    } else if (newFrontFile != null) {
      nextFrontPath = await _uploadFile(u.id, id, 'depan', newFrontFile);
      if (oldPaths.front != null && oldPaths.front != nextFrontPath) {
        toDelete.add(oldPaths.front!);
      }
    }

    if (removeBack) {
      if (oldPaths.back != null) toDelete.add(oldPaths.back!);
      nextBackPath = null;
    } else if (newBackFile != null) {
      nextBackPath = await _uploadFile(u.id, id, 'belakang', newBackFile);
      if (oldPaths.back != null && oldPaths.back != nextBackPath) {
        toDelete.add(oldPaths.back!);
      }
    }

    final patch = <String, dynamic>{
      'updated_at': DateTime.now().toUtc().toIso8601String(),
    };
    if (type != null) patch['type'] = type;
    if (customName != null) patch['custom_name'] = customName.isNotEmpty ? customName : null;
    if (number != null) patch['number'] = number.isNotEmpty ? number : null;
    if (ownerId != null) patch['owner_id'] = ownerId.isNotEmpty ? ownerId : null;
    if (category != null) patch['category'] = category;
    if (issuedAt != null) patch['issued_at'] = issuedAt.isNotEmpty ? issuedAt : null;
    if (lifetime != null) {
      patch['lifetime'] = lifetime;
      if (lifetime) patch['expires_at'] = null;
    }
    if (expiresAt != null && lifetime != true) {
      patch['expires_at'] = expiresAt.isNotEmpty ? expiresAt : null;
    }
    if (location != null) patch['location'] = location.isNotEmpty ? location : null;
    if (notes != null) patch['notes'] = notes.isNotEmpty ? notes : null;
    if (removeFront || newFrontFile != null) patch['photo_front_url'] = nextFrontPath;
    if (removeBack || newBackFile != null) patch['photo_back_url'] = nextBackPath;

    await _sb.from('documents').update(patch).eq('id', id);

    if (toDelete.isNotEmpty) {
      unawaited(_sb.storage.from(_bucket).remove(toDelete).catchError((_) => <FileObject>[]));
    }
    _photoPaths[id] = _DocPaths(front: nextFrontPath, back: nextBackPath);

    String? displayFront;
    if (removeFront) {
      displayFront = '';
    } else if (newFrontFile != null && nextFrontPath != null) {
      displayFront = await _signedUrlFor(nextFrontPath);
    }

    String? displayBack;
    if (removeBack) {
      displayBack = '';
    } else if (newBackFile != null && nextBackPath != null) {
      displayBack = await _signedUrlFor(nextBackPath);
    }

    final nowStr = DateTime.now().toUtc().toIso8601String();
    documents = documents.map((d) {
      if (d.id != id) return d;
      final isLife = lifetime ?? d.lifetime;
      return d.copyWith(
        type: type ?? d.type,
        customName: customName ?? d.customName,
        number: number ?? d.number,
        ownerId: ownerId ?? d.ownerId,
        category: category ?? d.category,
        issuedAt: issuedAt ?? d.issuedAt,
        expiresAt: isLife ? '' : (expiresAt ?? d.expiresAt),
        lifetime: isLife,
        location: location ?? d.location,
        notes: notes ?? d.notes,
        photoFront: displayFront ?? d.photoFront,
        photoBack: displayBack ?? d.photoBack,
        updatedAt: nowStr,
      );
    }).toList();

    notifyListeners();
    _resyncNotifications();
  }

  Future<void> deleteDocument(String id) async {
    _requireUser();
    final paths = _photoPaths[id];
    final toRemove = [paths?.front, paths?.back].whereType<String>().toList();
    await _sb.from('documents').delete().eq('id', id);
    if (toRemove.isNotEmpty) {
      unawaited(_sb.storage.from(_bucket).remove(toRemove).catchError((_) => <FileObject>[]));
    }
    _photoPaths.remove(id);
    documents = documents.where((d) => d.id != id).toList();
    notifyListeners();
    _resyncNotifications();
  }

  Future<void> updateSettings({
    bool? autoReminder,
    String? reminderTime,
    List<int>? reminderDays,
  }) async {
    settings = settings.copyWith(
      autoReminder: autoReminder,
      reminderTime: reminderTime,
      reminderDays: reminderDays,
    );
    notifyListeners();
    final u = user ?? _sb.auth.currentUser;
    if (u == null) return;
    try {
      await _sb.from('settings').upsert(
        {
          'user_id': u.id,
          'auto_reminder': settings.autoReminder,
          'reminder_time': settings.reminderTime,
          'reminder_days': settings.reminderDays,
        },
        onConflict: 'user_id',
      );
    } catch (e) {
      debugPrint('Gagal menyimpan pengaturan: $e');
    }
    _resyncNotifications();
  }

  Future<void> clearAll() async {
    final u = user ?? _sb.auth.currentUser;
    if (u == null) {
      _resetLocal();
      notifyListeners();
      return;
    }
    final paths = <String>[];
    for (final p in _photoPaths.values) {
      if (p.front != null) paths.add(p.front!);
      if (p.back != null) paths.add(p.back!);
    }
    await _sb.from('documents').delete().eq('user_id', u.id);
    await _sb.from('members').delete().eq('user_id', u.id);
    await _sb.from('settings').delete().eq('user_id', u.id);
    if (paths.isNotEmpty) {
      unawaited(_sb.storage.from(_bucket).remove(paths).catchError((_) => <FileObject>[]));
    }
    _resetLocal();
    ready = true;
    notifyListeners();
    _resyncNotifications();
  }

  void _resyncNotifications() {
    final u = user ?? _sb.auth.currentUser;
    if (u == null) return;
    unawaited(
      NotificationService.instance.syncReminders(
        userId: u.id,
        documents: documents,
        members: members,
        settings: settings,
      ),
    );
  }
}
