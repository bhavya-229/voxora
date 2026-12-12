import 'package:socket_io_client/socket_io_client.dart' as io;

class SocketService {
  io.Socket? _socket;
  bool _isConnected = false;

  bool get isConnected => _isConnected;

  void connect(String wsUrl, String token) {
    if (_socket != null && _socket!.connected) return;

    _socket = io.io(wsUrl, io.OptionBuilder()
      .setTransports(['websocket', 'polling'])
      .setAuth({'token': token}) // Send auth token
      .enableForceNew()
      .build());

    _socket!.onConnect((_) {
      _isConnected = true;
      print('🔌 Live real-time WS connection secured');
    });

    _socket!.onDisconnect((_) {
      _isConnected = false;
      print('❌ Link severed for socket connection');
    });
  }

  void disconnect() {
    _socket?.disconnect();
    _socket = null;
    _isConnected = false;
  }

  // Emitters
  void joinSession(String sessionId) {
    _socket?.emit('join_session', {'sessionId': sessionId});
  }

  void operatorTakeover(String sessionId) {
    _socket?.emit('operator_takeover', {'sessionId': sessionId});
  }

  void sendChatMessage(String sessionId, String role, String content) {
    _socket?.emit('send_chat_message', {
      'sessionId': sessionId,
      'role': role,
      'content': content,
    });
  }

  void sendWebRTCSignal(String sessionId, Map<String, dynamic> signal) {
    _socket?.emit('webrtc_signal', {
      'sessionId': sessionId,
      'signal': signal,
    });
  }

  // Event Receivers
  void onIncomingChatMessage(Function(Map<String, dynamic> data) callback) {
    _socket?.on('incoming_chat_message', (data) {
      if (data is Map) {
        callback(Map<String, dynamic>.from(data));
      }
    });
  }

  void onAgentAssigned(Function(Map<String, dynamic> data) callback) {
    _socket?.on('agent_assigned', (data) {
      if (data is Map) {
        callback(Map<String, dynamic>.from(data));
      }
    });
  }

  void onSessionTerminated(Function(Map<String, dynamic> data) callback) {
    _socket?.on('session_terminated', (data) {
      if (data is Map) {
        callback(Map<String, dynamic>.from(data));
      }
    });
  }

  void onNewSessionAwaiting(Function(Map<String, dynamic> data) callback) {
    _socket?.on('new_session_awaiting', (data) {
      if (data is Map) {
        callback(Map<String, dynamic>.from(data));
      }
    });
  }

  void onSessionQueueUpdated(Function(Map<String, dynamic> data) callback) {
    _socket?.on('session_queue_updated', (data) {
      if (data is Map) {
        callback(Map<String, dynamic>.from(data));
      }
    });
  }

  void onWebRTCSignal(Function(Map<String, dynamic> data) callback) {
    _socket?.on('webrtc_signal', (data) {
      if (data is Map) {
        callback(Map<String, dynamic>.from(data));
      }
    });
  }
}
