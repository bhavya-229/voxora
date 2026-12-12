import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../models/models.dart';
import '../services/api_service.dart';

class AuthProvider extends ChangeNotifier {
  final ApiService apiService;
  StaffUser? _currentUser;
  bool _isLoading = false;
  String? _error;

  AuthProvider({required this.apiService});

  StaffUser? get currentUser => _currentUser;
  bool get isLoading => _isLoading;
  bool get isAuthenticated => apiService.isAuthenticated;
  String? get error => _error;

  Future<void> checkAuth() async {
    _isLoading = true;
    notifyListeners();

    try {
      await apiService.init();
      if (apiService.isAuthenticated) {
        final prefs = await SharedPreferences.getInstance();
        final cachedUserJson = prefs.getString('livechat_staff_user');
        
        if (cachedUserJson != null) {
          try {
            _currentUser = StaffUser.fromJson(jsonDecode(cachedUserJson));
            _isLoading = false;
            notifyListeners(); // instantly enter queue screen with cached session
          } catch (_) {}
        }

        try {
          final freshUser = await apiService.getProfile();
          _currentUser = freshUser;
          await prefs.setString('livechat_staff_user', jsonEncode(freshUser.toJson()));
        } catch (e) {
          // Only log out if the backend explicitly rejects the credentials (e.g. 401)
          if (e.toString().toLowerCase().contains('unauthorized') || 
              e.toString().contains('401')) {
            _currentUser = null;
            await apiService.logout();
          }
        }
      }
    } catch (e) {
      _error = e.toString();
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> login(String username, String password) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      final data = await apiService.login(username, password);
      _currentUser = StaffUser.fromJson(data['staff']);
      return true;
    } catch (e) {
      _error = e.toString().replaceAll('Exception: ', '');
      return false;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> logout() async {
    _isLoading = true;
    notifyListeners();

    try {
      await apiService.logout();
      _currentUser = null;
    } catch (e) {
      _error = e.toString();
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }
}
