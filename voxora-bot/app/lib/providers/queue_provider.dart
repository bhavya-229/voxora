import 'package:flutter/material.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import '../models/models.dart';
import '../services/api_service.dart';
import '../services/socket_service.dart';

class QueueProvider extends ChangeNotifier {
  final ApiService apiService;
  final SocketService socketService;
  final FlutterLocalNotificationsPlugin flutterLocalNotificationsPlugin = FlutterLocalNotificationsPlugin();

  Map<String, List<ChatSession>> _poolQueues = {}; // poolId -> list of sessions
  ChatSession? _activeSession;
  List<ChatMessage> _messages = [];
  bool _isLoading = false;
  bool _isSocketListenersSetup = false;

  QueueProvider({required this.apiService, required this.socketService}) {
    _initNotifications();
  }

  Map<String, List<ChatSession>> get poolQueues => _poolQueues;
  ChatSession? get activeSession => _activeSession;
  List<ChatMessage> get messages => _messages;
  bool get isLoading => _isLoading;

  List<ChatSession> getWaitingSessions(String poolId) {
    final list = _poolQueues[poolId] ?? [];
    return list.where((s) {
      final status = s.status.toLowerCase();
      return status != 'completed' &&
          status != 'closed' &&
          status != 'agent_connected' &&
          status != 'missed_call' &&
          status != 'voicemail';
    }).toList();
  }

  List<ChatSession> getMissedCalls() {
    final List<ChatSession> missed = [];
    for (var list in _poolQueues.values) {
      for (var s in list) {
        if (s.status.toLowerCase() == 'missed_call') {
          if (!missed.any((m) => m.id == s.id)) {
            missed.add(s);
          }
        }
      }
    }
    return missed;
  }

  List<ChatSession> getVoicemails() {
    final List<ChatSession> voicemails = [];
    for (var list in _poolQueues.values) {
      for (var s in list) {
        if (s.status.toLowerCase() == 'voicemail') {
          if (!voicemails.any((v) => v.id == s.id)) {
            voicemails.add(s);
          }
        }
      }
    }
    return voicemails;
  }

  List<ChatSession> getMyActiveSessions() {
    final List<ChatSession> active = [];
    for (var list in _poolQueues.values) {
      for (var s in list) {
        if (s.status.toLowerCase() == 'agent_connected') {
          if (!active.any((a) => a.id == s.id)) {
            active.add(s);
          }
        }
      }
    }
    return active;
  }

  void _initNotifications() {
    const androidInit = AndroidInitializationSettings('@mipmap/ic_launcher');
    const iosInit = DarwinInitializationSettings();
    const initSettings = InitializationSettings(android: androidInit, iOS: iosInit);
    flutterLocalNotificationsPlugin.initialize(initSettings);
  }

  void _showNotification(String title, String body) async {
    const androidDetails = AndroidNotificationDetails(
      'incoming_queue_channel',
      'Incoming Queues',
      channelDescription: 'Alerts when a customer enters live chat queue',
      importance: Importance.max,
      priority: Priority.high,
      playSound: true,
    );
    const iosDetails = DarwinNotificationDetails(presentSound: true);
    const details = NotificationDetails(android: androidDetails, iOS: iosDetails);
    await flutterLocalNotificationsPlugin.show(
      DateTime.now().millisecond,
      title,
      body,
      details,
    );
  }

  // Setup sockets when staff profile is fetched
  void setupSocketListeners(StaffUser user) {
    if (_isSocketListenersSetup) return;
    _isSocketListenersSetup = true;

    final parsedUri = Uri.parse(apiService.baseUrl);
    final wsScheme = parsedUri.scheme == 'https' ? 'wss' : 'ws';
    final wsUrl = '$wsScheme://${parsedUri.host}:3002';
    socketService.connect(wsUrl, ''); // Token will be injected internally

    socketService.onNewSessionAwaiting((data) {
      final sessionId = data['sessionId'] as String;
      final poolId = data['poolId'] as String;
      final channel = data['channel'] as String? ?? 'chat';

      // Check if this agent is assigned to this pool
      final belongsToAgent = user.pools.any((p) => p.id == poolId);
      if (belongsToAgent) {
        _showNotification(
          '🔔 New Incoming Call/Chat Queue!',
          'A customer is waiting in the queue on channel: $channel',
        );
        refreshAllQueues(user.pools);
      }
    });

    socketService.onSessionQueueUpdated((data) {
      refreshAllQueues(user.pools);
    });

    socketService.onAgentAssigned((data) {
      final sessionId = data['sessionId'] as String;
      final assignedStaffId = data['assignedStaffId'] as String;

      if (_activeSession != null && _activeSession!.id == sessionId) {
        if (assignedStaffId != user.id) {
          // Handover taken by someone else
          _activeSession = null;
          _messages.clear();
          notifyListeners();
        }
      }
      refreshAllQueues(user.pools);
    });

    socketService.onIncomingChatMessage((data) {
      final sessionId = data['sessionId'] as String?;
      // Fallback: If payload lacks sessionId, check if we have an active session
      if (_activeSession != null && (sessionId == null || _activeSession!.id == sessionId)) {
        _messages.add(ChatMessage.fromJson(data));
        notifyListeners();
      }
    });

    socketService.onSessionTerminated((data) {
      final sessionId = data['sessionId'] as String;
      if (_activeSession != null && _activeSession!.id == sessionId) {
        _activeSession = null;
        _messages.clear();
        notifyListeners();
      }
      refreshAllQueues(user.pools);
    });
  }

  Future<void> refreshAllQueues(List<Pool> pools) async {
    if (pools.isEmpty) return;
    _isLoading = true;
    notifyListeners();

    try {
      final Map<String, List<ChatSession>> updatedQueues = {};
      for (var pool in pools) {
        final sessions = await apiService.getQueueSessions(pool.id);
        updatedQueues[pool.id] = sessions;
      }
      _poolQueues = updatedQueues;
    } catch (e) {
      print('Error fetching queues: $e');
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> takeover(String sessionId) async {
    _isLoading = true;
    notifyListeners();

    try {
      await apiService.takeoverSession(sessionId);
      
      // Find the session in our local map
      ChatSession? found;
      for (var list in _poolQueues.values) {
        final matches = list.where((s) => s.id == sessionId);
        if (matches.isNotEmpty) {
          found = matches.first;
          break;
        }
      }

      _activeSession = found ?? ChatSession(
        id: sessionId,
        status: 'active',
        channel: 'chat',
        startedAt: DateTime.now(),
        customerName: 'Customer',
      );

      socketService.joinSession(sessionId);
      socketService.operatorTakeover(sessionId);
      
      await fetchMessages(sessionId);
    } catch (e) {
      print('Takeover failed: $e');
      rethrow;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> fetchMessages(String sessionId) async {
    try {
      _messages = await apiService.getSessionMessages(sessionId);
      notifyListeners();
    } catch (e) {
      print('Error fetching messages: $e');
    }
  }

  Future<void> sendTextMessage(String content) async {
    if (_activeSession == null || content.trim().isEmpty) return;

    final sessionId = _activeSession!.id;
    final messageText = content.trim();

    // Optimistically insert locally
    final localMsg = ChatMessage(
      role: 'agent',
      content: messageText,
      sentAt: DateTime.now(),
    );
    _messages.add(localMsg);
    notifyListeners();

    try {
      await apiService.sendChatMessage(sessionId, messageText, 'bot');
      socketService.sendChatMessage(sessionId, 'agent', messageText);
    } catch (e) {
      print('Send message failed: $e');
    }
  }

  Future<void> closeActiveSession() async {
    if (_activeSession == null) return;
    final sessionId = _activeSession!.id;

    try {
      await apiService.transferOrCloseSession(sessionId, 'completed');
      await apiService.sendChatMessage(sessionId, '🛑 Session closed by live agent.', 'system');
      
      _activeSession = null;
      _messages.clear();
      notifyListeners();
    } catch (e) {
      print('Error closing session: $e');
    }
  }

  void setActiveSession(ChatSession? session) {
    _activeSession = session;
    if (session == null) {
      _messages.clear();
    }
    notifyListeners();
  }

  @override
  void dispose() {
    socketService.disconnect();
    super.dispose();
  }
}
