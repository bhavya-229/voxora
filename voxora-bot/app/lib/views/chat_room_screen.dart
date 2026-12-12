import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:audioplayers/audioplayers.dart';
import '../providers/call_provider.dart';
import '../providers/queue_provider.dart';

class ChatRoomScreen extends StatefulWidget {
  const ChatRoomScreen({super.key});

  @override
  State<ChatRoomScreen> createState() => _ChatRoomScreenState();
}

class _ChatRoomScreenState extends State<ChatRoomScreen> {
  final _messageController = TextEditingController();
  final _scrollController = ScrollController();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      Provider.of<CallProvider>(context, listen: false).initRenderers();
    });
  }

  void _scrollToBottom() {
    if (_scrollController.hasClients) {
      _scrollController.animateTo(
        _scrollController.position.maxScrollExtent,
        duration: const Duration(milliseconds: 300),
        curve: Curves.easeOut,
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final queueProv = Provider.of<QueueProvider>(context);
    final callProv = Provider.of<CallProvider>(context);
    final session = queueProv.activeSession;

    if (session == null) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        Navigator.of(context).popUntil((route) => route.isFirst);
      });
      return const Scaffold(
        backgroundColor: Color(0xFF0F172A),
        body: Center(
          child: CircularProgressIndicator(color: Color(0xFFFF5A5F)),
        ),
      );
    }

    final isVoice = session.channel == 'voice';
    final isReadOnly = ['completed', 'closed', 'missed_call', 'voicemail'].contains(session.status.toLowerCase());

    // Auto-scroll messages to bottom
    WidgetsBinding.instance.addPostFrameCallback((_) => _scrollToBottom());

    return Scaffold(
      backgroundColor: const Color(0xFF0F172A),
      appBar: AppBar(
        backgroundColor: const Color(0xFF1E293B),
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(session.customerName, style: const TextStyle(color: Colors.white, fontSize: 16)),
            Text(
              isVoice ? 'Voice Session' : 'Chat Session',
              style: TextStyle(color: Colors.white.withOpacity(0.6), fontSize: 12),
            ),
          ],
        ),
        actions: [
          if (!isReadOnly)
            IconButton(
              icon: const Icon(Icons.close, color: Colors.redAccent),
            onPressed: () async {
              final confirm = await showDialog<bool>(
                context: context,
                builder: (context) => AlertDialog(
                  title: const Text('End Session?'),
                  content: const Text('Are you sure you want to close this live support session?'),
                  actions: [
                    TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Cancel')),
                    TextButton(onPressed: () => Navigator.pop(context, true), child: const Text('End')),
                  ],
                ),
              );

              if (confirm == true) {
                if (mounted) Navigator.pop(context);
                if (callProv.isCallActive) {
                  await callProv.stopCall();
                }
                await queueProv.closeActiveSession();
              }
            },
          )
        ],
      ),
      body: Column(
        children: [
          // ── Voicemail Info Banner ──
          if (session.status.toLowerCase() == 'voicemail') ...[
            Container(
              padding: const EdgeInsets.all(16),
              color: const Color(0xFF1E1B4B).withOpacity(0.4),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const Text(
                        '📨 VOICEMAIL RECORDING',
                        style: TextStyle(
                          color: Color(0xFFc4b5fd),
                          fontWeight: FontWeight.bold,
                          fontSize: 12,
                          letterSpacing: 1.1,
                        ),
                      ),
                      const Spacer(),
                      if (session.recordingDuration != null)
                        Text(
                          'Duration: ${session.recordingDuration!.toInt() ~/ 60}:${(session.recordingDuration!.toInt() % 60).toString().padLeft(2, '0')}',
                          style: const TextStyle(color: Colors.white60, fontSize: 11),
                        ),
                    ],
                  ),
                  if (session.extractedEmail != null && session.extractedEmail!.isNotEmpty) ...[
                    const SizedBox(height: 6),
                    Text(
                      '✉️ Email: ${session.extractedEmail}',
                      style: const TextStyle(color: Colors.white70, fontSize: 12, fontWeight: FontWeight.bold),
                    ),
                  ],
                  if (session.recordingUrl != null && session.recordingUrl!.isNotEmpty) ...[
                    const SizedBox(height: 12),
                    VoicemailAudioPlayer(
                      url: getAudioUrl(session.recordingUrl!, queueProv.apiService.baseUrl),
                    ),
                  ],
                ],
              ),
            ),
          ],

          // ── WebRTC Calling Panel for Voice Channels ──
          if (isVoice && !isReadOnly) ...[
            Container(
              padding: const EdgeInsets.all(16),
              color: const Color(0xFF1E293B),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Text(
                        'WebRTC Audio Call',
                        style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Status: ${callProv.callStatus.toUpperCase()}',
                        style: TextStyle(
                          color: callProv.callStatus == 'connected' ? Colors.green : Colors.white60,
                          fontSize: 12,
                        ),
                      ),
                    ],
                  ),
                  Row(
                    children: [
                      if (!callProv.isCallActive)
                        IconButton(
                          icon: const CircleAvatar(
                            backgroundColor: Color(0xFF10B981),
                            child: Icon(Icons.call, color: Colors.white),
                          ),
                          onPressed: () => callProv.startCall(session.id),
                        )
                      else ...[
                        IconButton(
                          icon: CircleAvatar(
                            backgroundColor: callProv.isMuted ? Colors.redAccent : Colors.white24,
                            child: Icon(
                              callProv.isMuted ? Icons.mic_off : Icons.mic,
                              color: Colors.white,
                            ),
                          ),
                          onPressed: callProv.toggleMute,
                        ),
                        const SizedBox(width: 8),
                        IconButton(
                          icon: const CircleAvatar(
                            backgroundColor: Colors.redAccent,
                            child: Icon(Icons.call_end, color: Colors.white),
                          ),
                          onPressed: callProv.stopCall,
                        ),
                      ]
                    ],
                  )
                ],
              ),
            ),
          ],

          // ── Message Stream ──
          Expanded(
            child: ListView.builder(
              controller: _scrollController,
              padding: const EdgeInsets.all(16),
              itemCount: queueProv.messages.length,
              itemBuilder: (context, index) {
                final msg = queueProv.messages[index];
                final isMe = msg.role == 'agent' || msg.role == 'bot' || msg.role == 'assistant';
                final isSystem = msg.role == 'system';

                if (isSystem) {
                  return Container(
                    margin: const EdgeInsets.symmetric(vertical: 8),
                    alignment: Alignment.center,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                      decoration: BoxDecoration(
                        color: Colors.white.withOpacity(0.08),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(
                        msg.content,
                        style: const TextStyle(color: Colors.white60, fontSize: 12),
                      ),
                    ),
                  );
                }

                return Align(
                  alignment: isMe ? Alignment.centerRight : Alignment.centerLeft,
                  child: Container(
                    margin: const EdgeInsets.symmetric(vertical: 6),
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                    decoration: BoxDecoration(
                      color: isMe ? const Color(0xFFFF5A5F) : const Color(0xFF1E293B),
                      borderRadius: BorderRadius.only(
                        topLeft: const Radius.circular(12),
                        topRight: const Radius.circular(12),
                        bottomLeft: isMe ? const Radius.circular(12) : const Radius.circular(0),
                        bottomRight: isMe ? const Radius.circular(0) : const Radius.circular(12),
                      ),
                    ),
                    child: Column(
                      crossAxisAlignment: isMe ? CrossAxisAlignment.end : CrossAxisAlignment.start,
                      children: [
                        Text(
                          msg.content,
                          style: const TextStyle(color: Colors.white, fontSize: 14),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          '${msg.sentAt.hour}:${msg.sentAt.minute.toString().padLeft(2, '0')}',
                          style: TextStyle(color: Colors.white.withOpacity(0.4), fontSize: 10),
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
          ),

          // ── Text Input Panel / Read-Only Banner ──
          SafeArea(
            top: false,
            child: isReadOnly
                ? Container(
                    width: double.infinity,
                    padding: const EdgeInsets.symmetric(vertical: 20),
                    color: const Color(0xFF1E293B),
                    child: Center(
                      child: Text(
                        session.status.toLowerCase() == 'voicemail'
                            ? '📨 Voicemail — read-only transcript.'
                            : '🛑 Session closed / read-only log.',
                        style: const TextStyle(color: Colors.white60, fontStyle: FontStyle.italic),
                      ),
                    ),
                  )
                : Container(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                    color: const Color(0xFF1E293B),
                    child: Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: _messageController,
                            style: const TextStyle(color: Colors.white),
                            decoration: const InputDecoration(
                              hintText: 'Type your message...',
                              hintStyle: TextStyle(color: Colors.white30),
                              border: InputBorder.none,
                            ),
                            onSubmitted: (text) {
                              if (text.isNotEmpty) {
                                queueProv.sendTextMessage(text);
                                _messageController.clear();
                              }
                            },
                          ),
                        ),
                        IconButton(
                          icon: const Icon(Icons.send, color: Color(0xFFFF5A5F)),
                          onPressed: () {
                            if (_messageController.text.isNotEmpty) {
                              queueProv.sendTextMessage(_messageController.text);
                              _messageController.clear();
                            }
                          },
                        ),
                      ],
                    ),
                  ),
          ),
        ],
      ),
    );
  }

  @override
  void dispose() {
    _messageController.dispose();
    _scrollController.dispose();
    super.dispose();
  }
}

String getAudioUrl(String path, String apiBaseUrl) {
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  final cleanBase = apiBaseUrl.endsWith('/') ? apiBaseUrl.substring(0, apiBaseUrl.length - 1) : apiBaseUrl;
  final cleanPath = path.startsWith('/') ? path : '/$path';
  return cleanBase + cleanPath;
}

class VoicemailAudioPlayer extends StatefulWidget {
  final String url;
  const VoicemailAudioPlayer({super.key, required this.url});

  @override
  State<VoicemailAudioPlayer> createState() => _VoicemailAudioPlayerState();
}

class _VoicemailAudioPlayerState extends State<VoicemailAudioPlayer> {
  late AudioPlayer _audioPlayer;
  bool _isPlaying = false;
  Duration _duration = Duration.zero;
  Duration _position = Duration.zero;

  @override
  void initState() {
    super.initState();
    _audioPlayer = AudioPlayer();

    _audioPlayer.onPlayerStateChanged.listen((state) {
      if (mounted) {
        setState(() {
          _isPlaying = state == PlayerState.playing;
        });
      }
    });

    _audioPlayer.onDurationChanged.listen((newDuration) {
      if (mounted) {
        setState(() {
          _duration = newDuration;
        });
      }
    });

    _audioPlayer.onPositionChanged.listen((newPosition) {
      if (mounted) {
        setState(() {
          _position = newPosition;
        });
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      decoration: BoxDecoration(
        color: Colors.white.withOpacity(0.05),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: Colors.white10),
      ),
      child: Row(
        children: [
          IconButton(
            icon: Icon(
              _isPlaying ? Icons.pause_circle_filled : Icons.play_circle_filled,
              size: 40,
              color: const Color(0xFF8B5CF6),
            ),
            onPressed: () async {
              if (_isPlaying) {
                await _audioPlayer.pause();
              } else {
                await _audioPlayer.play(UrlSource(widget.url));
              }
            },
          ),
          Expanded(
            child: Slider(
              min: 0,
              max: _duration.inMilliseconds.toDouble() > 0
                  ? _duration.inMilliseconds.toDouble()
                  : 1.0,
              value: _position.inMilliseconds.toDouble().clamp(
                    0.0,
                    _duration.inMilliseconds.toDouble() > 0
                        ? _duration.inMilliseconds.toDouble()
                        : 1.0,
                  ),
              activeColor: const Color(0xFF8B5CF6),
              inactiveColor: Colors.white24,
              onChanged: (value) async {
                final position = Duration(milliseconds: value.toInt());
                await _audioPlayer.seek(position);
              },
            ),
          ),
          Text(
            '${_position.inMinutes}:${(_position.inSeconds % 60).toString().padLeft(2, '0')} / ${_duration.inMinutes}:${(_duration.inSeconds % 60).toString().padLeft(2, '0')}',
            style: const TextStyle(color: Colors.white60, fontSize: 12),
          ),
        ],
      ),
    );
  }

  @override
  void dispose() {
    _audioPlayer.dispose();
    super.dispose();
  }
}
