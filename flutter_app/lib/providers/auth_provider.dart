import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

class AuthProvider extends ChangeNotifier {
  User? _user;
  bool _isLoading = true;

  User? get user => _user;
  bool get isLoading => _isLoading;
  bool get isLoggedIn => _user != null;

  final _supabase = Supabase.instance.client;

  Future<void> init() async {
    // Listen to Supabase auth state changes
    _supabase.auth.onAuthStateChange.listen((data) {
      _user = data.session?.user;
      notifyListeners();
    });

    // Check current session
    final session = _supabase.auth.currentSession;
    _user = session?.user;
    _isLoading = false;
    notifyListeners();
  }

  Future<void> login(String email, String password) async {
    final res = await _supabase.auth.signInWithPassword(
      email: email,
      password: password,
    );
    _user = res.user;
    notifyListeners();
  }

  Future<void> logout() async {
    await _supabase.auth.signOut();
    _user = null;
    notifyListeners();
  }

  String get userInitials {
    if (_user?.email != null && _user!.email!.isNotEmpty) {
      return _user!.email!.substring(0, 2).toUpperCase();
    }
    return 'AD';
  }

  String get displayName {
    return _user?.userMetadata?['name'] ?? _user?.email ?? 'Admin Vincons';
  }

  String get displayEmail {
    return _user?.email ?? 'vincons@company.com';
  }
}
