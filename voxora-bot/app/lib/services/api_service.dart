import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import '../models/models.dart';

class ApiService {
  final String baseUrl;
  String? _token;

  ApiService({required this.baseUrl});

  Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    _token = prefs.getString('livechat_staff_token');
  }

  bool get isAuthenticated => _token != null;

  Map<String, String> _headers() {
    final headers = {'Content-Type': 'application/json'};
    if (_token != null) {
      headers['Authorization'] = 'Bearer $_token';
    }
    return headers;
  }

  Future<Map<String, dynamic>> login(String username, String password) async {
    final url = Uri.parse('$baseUrl/api/livechat-staff/login');
    final response = await http.post(
      url,
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'username': username, 'password': password}),
    );

    if (response.statusCode == 200) {
      final data = jsonDecode(response.body);
      _token = data['token'] as String;
      
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('livechat_staff_token', _token!);
      await prefs.setString('livechat_staff_user', jsonEncode(data['staff']));
      
      return data;
    } else {
      final errorData = jsonDecode(response.body);
      throw Exception(errorData['error'] ?? 'Login failed');
    }
  }

  Future<StaffUser> getProfile() async {
    final url = Uri.parse('$baseUrl/api/livechat-staff/me');
    final response = await http.get(url, headers: _headers());

    if (response.statusCode == 200) {
      final data = jsonDecode(response.body);
      return StaffUser.fromJson(data);
    } else if (response.statusCode == 401) {
      await logout();
      throw Exception('Unauthorized');
    } else {
      throw Exception('Failed to fetch profile');
    }
  }

  Future<List<ChatSession>> getQueueSessions(String poolId) async {
    final url = Uri.parse('$baseUrl/api/livechat/sessions?poolId=$poolId');
    final response = await http.get(url, headers: _headers());

    if (response.statusCode == 200) {
      final List<dynamic> list = jsonDecode(response.body);
      return list.map((item) => ChatSession.fromJson(item)).toList();
    } else {
      throw Exception('Failed to load queue sessions');
    }
  }

  Future<void> takeoverSession(String sessionId) async {
    final url = Uri.parse('$baseUrl/api/livechat/sessions/$sessionId/takeover');
    final response = await http.post(url, headers: _headers());

    if (response.statusCode != 200) {
      final errorData = jsonDecode(response.body);
      throw Exception(errorData['error'] ?? 'Takeover failed');
    }
  }

  Future<List<ChatMessage>> getSessionMessages(String sessionId) async {
    final url = Uri.parse('$baseUrl/api/chat/sessions/$sessionId/messages');
    final response = await http.get(url, headers: _headers());

    if (response.statusCode == 200) {
      final List<dynamic> list = jsonDecode(response.body);
      return list.map((item) => ChatMessage.fromJson(item)).toList();
    } else {
      throw Exception('Failed to load messages');
    }
  }

  Future<void> sendChatMessage(String sessionId, String content, String role) async {
    final url = Uri.parse('$baseUrl/api/chat/sessions/$sessionId/messages');
    final response = await http.post(
      url,
      headers: _headers(),
      body: jsonEncode({'role': role, 'content': content}),
    );

    if (response.statusCode != 200) {
      throw Exception('Failed to send message');
    }
  }

  Future<void> transferOrCloseSession(String sessionId, String status) async {
    final url = Uri.parse('$baseUrl/api/chat/sessions/$sessionId/transfer');
    final response = await http.patch(
      url,
      headers: _headers(),
      body: jsonEncode({'status': status}),
    );

    if (response.statusCode != 200) {
      throw Exception('Failed to update session status');
    }
  }

  Future<void> logout() async {
    _token = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('livechat_staff_token');
    await prefs.remove('livechat_staff_user');
  }
}
