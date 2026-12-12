class Pool {
  final String id;
  final String name;

  Pool({required this.id, required this.name});

  factory Pool.fromJson(Map<String, dynamic> json) {
    return Pool(
      id: json['id'] as String,
      name: json['name'] as String,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
      };
}

class StaffUser {
  final String id;
  final String username;
  final String email;
  final String displayName;
  final String? voiceModel;
  final String? sttModel;
  final List<Pool> pools;

  StaffUser({
    required this.id,
    required this.username,
    required this.email,
    required this.displayName,
    this.voiceModel,
    this.sttModel,
    required this.pools,
  });

  factory StaffUser.fromJson(Map<String, dynamic> json) {
    return StaffUser(
      id: json['id'] as String,
      username: json['username'] as String,
      email: json['email'] as String,
      displayName: json['displayName'] as String,
      voiceModel: json['voiceModel'] as String?,
      sttModel: json['sttModel'] as String?,
      pools: (json['pools'] as List<dynamic>?)
              ?.map((p) => Pool.fromJson(p as Map<String, dynamic>))
              .toList() ??
          [],
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'username': username,
        'email': email,
        'displayName': displayName,
        'voiceModel': voiceModel,
        'sttModel': sttModel,
        'pools': pools.map((p) => p.toJson()).toList(),
      };
}

class ChatSession {
  final String id;
  final String status;
  final String channel;
  final DateTime startedAt;
  final String customerName;
  final String? extractedEmail;
  final double? recordingDuration;
  final String? recordingUrl;

  ChatSession({
    required this.id,
    required this.status,
    required this.channel,
    required this.startedAt,
    required this.customerName,
    this.extractedEmail,
    this.recordingDuration,
    this.recordingUrl,
  });

  factory ChatSession.fromJson(Map<String, dynamic> json) {
    // Determine customer name
    String custName = 'Anonymous';
    if (json['customer'] != null && json['customer']['name'] != null) {
      custName = json['customer']['name'] as String;
    }

    // Handle recordingDuration parsing safely
    double? recDuration;
    if (json['recordingDuration'] != null) {
      recDuration = (json['recordingDuration'] as num).toDouble();
    }

    return ChatSession(
      id: json['id'] as String,
      status: json['status'] as String,
      channel: json['channel'] as String? ?? 'chat',
      startedAt: DateTime.parse(json['startedAt'] ?? json['createdAt'] ?? DateTime.now().toIso8601String()),
      customerName: custName,
      extractedEmail: json['extractedEmail'] as String?,
      recordingDuration: recDuration,
      recordingUrl: json['recordingUrl'] as String?,
    );
  }
}

class ChatMessage {
  final String role;
  final String content;
  final DateTime sentAt;

  ChatMessage({
    required this.role,
    required this.content,
    required this.sentAt,
  });

  factory ChatMessage.fromJson(Map<String, dynamic> json) {
    return ChatMessage(
      role: json['role'] as String? ?? json['from'] as String? ?? 'user',
      content: json['content'] as String? ?? '',
      sentAt: DateTime.parse(json['sent_at'] ?? json['sentAt'] ?? DateTime.now().toIso8601String()),
    );
  }
}
