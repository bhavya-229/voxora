import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:permission_handler/permission_handler.dart';
import '../providers/auth_provider.dart';
import '../providers/queue_provider.dart';
import 'chat_room_screen.dart';
import 'login_screen.dart';

class QueueScreen extends StatefulWidget {
  const QueueScreen({super.key});

  @override
  State<QueueScreen> createState() => _QueueScreenState();
}

class _QueueScreenState extends State<QueueScreen> {
  @override
  void initState() {
    super.initState();
    _requestPermissions();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final user = Provider.of<AuthProvider>(context, listen: false).currentUser;
      if (user != null) {
        final qProv = Provider.of<QueueProvider>(context, listen: false);
        qProv.setupSocketListeners(user);
        qProv.refreshAllQueues(user.pools);
      }
    });
  }

  Future<void> _requestPermissions() async {
    await [
      Permission.notification,
      Permission.microphone,
    ].request();
  }

  @override
  Widget build(BuildContext context) {
    final authProv = Provider.of<AuthProvider>(context);
    final queueProv = Provider.of<QueueProvider>(context);
    final user = authProv.currentUser;

    if (user == null) {
      return const LoginScreen();
    }

    return DefaultTabController(
      length: 4,
      child: Scaffold(
        backgroundColor: const Color(0xFF0F172A),
        appBar: AppBar(
          backgroundColor: const Color(0xFF1E293B),
          title: Row(
            children: [
              const Icon(Icons.circle, color: Color(0xFF10B981), size: 12),
              const SizedBox(width: 8),
              Text(
                user.displayName,
                style: const TextStyle(color: Colors.white, fontSize: 18),
              ),
            ],
          ),
          actions: [
            IconButton(
              icon: const Icon(Icons.refresh, color: Colors.white),
              onPressed: () => queueProv.refreshAllQueues(user.pools),
            ),
            IconButton(
              icon: const Icon(Icons.logout, color: Colors.white),
              onPressed: () async {
                await authProv.logout();
                if (mounted) {
                  Navigator.pushReplacement(
                    context,
                    MaterialPageRoute(builder: (context) => const LoginScreen()),
                  );
                }
              },
            ),
          ],
          bottom: const TabBar(
            isScrollable: true,
            tabAlignment: TabAlignment.start,
            tabs: [
              Tab(text: 'My Active'),
              Tab(text: 'Awaiting'),
              Tab(text: 'Missed Calls'),
              Tab(text: 'Voicemails'),
            ],
            indicatorColor: Color(0xFFFF5A5F),
            labelColor: Colors.white,
            unselectedLabelColor: Colors.white60,
          ),
        ),
        body: TabBarView(
          children: [
            _buildMyActiveTab(queueProv),
            _buildActiveQueuesTab(user, queueProv),
            _buildMissedCallsTab(queueProv),
            _buildVoicemailsTab(queueProv),
          ],
        ),
      ),
    );
  }

  Widget _buildMyActiveTab(QueueProvider queueProv) {
    final active = queueProv.getMyActiveSessions();

    if (active.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24.0),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(Icons.forum_outlined, size: 48, color: Colors.white24),
              const SizedBox(height: 12),
              Text(
                'No active ongoing chats or calls.',
                textAlign: TextAlign.center,
                style: TextStyle(color: Colors.white.withOpacity(0.4), fontSize: 15),
              ),
            ],
          ),
        ),
      );
    }

    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: active.length,
      itemBuilder: (context, index) {
        final session = active[index];
        final isVoice = session.channel == 'voice';

        return Card(
          color: const Color(0xFF1E293B),
          margin: const EdgeInsets.only(bottom: 12),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
            side: const BorderSide(color: Color(0xFFFF5A5F), width: 0.5),
          ),
          child: ListTile(
            leading: CircleAvatar(
              backgroundColor: const Color(0xFFFF5A5F).withOpacity(0.2),
              child: Icon(
                isVoice ? Icons.phone_in_talk : Icons.chat,
                color: const Color(0xFFFF5A5F),
              ),
            ),
            title: Text(
              session.customerName,
              style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold),
            ),
            subtitle: Text(
              'Active | ID: ${session.id.substring(0, 8)}...',
              style: const TextStyle(color: Colors.white60, fontSize: 12),
            ),
            trailing: ElevatedButton(
              onPressed: () async {
                await queueProv.fetchMessages(session.id);
                queueProv.setActiveSession(session);
                // Also join/emit socket handshake in case connection dropped
                queueProv.socketService.joinSession(session.id);
                if (mounted) {
                  Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (context) => const ChatRoomScreen(),
                    ),
                  );
                }
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF1E293B),
                side: const BorderSide(color: Color(0xFFFF5A5F)),
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(8),
                ),
              ),
              child: const Text(
                'Open',
                style: TextStyle(color: Color(0xFFFF5A5F), fontWeight: FontWeight.bold),
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildActiveQueuesTab(user, QueueProvider queueProv) {
    if (user.pools.isEmpty) {
      return const Center(
        child: Text(
          'No pools assigned to your profile.',
          style: TextStyle(color: Colors.white60, fontSize: 16),
        ),
      );
    }

    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: user.pools.length,
      itemBuilder: (context, index) {
        final pool = user.pools[index];
        final sessions = queueProv.getWaitingSessions(pool.id);

        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 8.0),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    pool.name.toUpperCase(),
                    style: const TextStyle(
                      color: Color(0xFFFF5A5F),
                      fontSize: 14,
                      fontWeight: FontWeight.bold,
                      letterSpacing: 1.2,
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: const Color(0xFF1E293B),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Text(
                      '${sessions.length} waiting',
                      style: const TextStyle(color: Colors.white60, fontSize: 12),
                    ),
                  ),
                ],
              ),
            ),
            const Divider(color: Colors.white12),
            if (sessions.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 16.0),
                child: Text(
                  'Queue is clear. No active handoffs.',
                  style: TextStyle(color: Colors.white.withOpacity(0.3), fontSize: 13),
                ),
              )
            else
              ...sessions.map((session) {
                final isVoice = session.channel == 'voice';
                return Card(
                  color: const Color(0xFF1E293B),
                  margin: const EdgeInsets.only(bottom: 12),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: ListTile(
                    leading: CircleAvatar(
                      backgroundColor: isVoice
                          ? const Color(0xFF10B981).withOpacity(0.2)
                          : const Color(0xFF6366F1).withOpacity(0.2),
                      child: Icon(
                        isVoice ? Icons.phone : Icons.chat_bubble,
                        color: isVoice ? const Color(0xFF10B981) : const Color(0xFF6366F1),
                      ),
                    ),
                    title: Text(
                      session.customerName,
                      style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold),
                    ),
                    subtitle: Text(
                      'ID: ${session.id.substring(0, 8)}...',
                      style: const TextStyle(color: Colors.white60, fontSize: 12),
                    ),
                    trailing: ElevatedButton(
                      onPressed: () async {
                        try {
                          await queueProv.takeover(session.id);
                          if (mounted) {
                            Navigator.push(
                              context,
                              MaterialPageRoute(
                                builder: (context) => const ChatRoomScreen(),
                              ),
                            );
                          }
                        } catch (e) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(content: Text('Failed to accept session: $e')),
                          );
                        }
                      },
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFFFF5A5F),
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(8),
                        ),
                      ),
                      child: const Text(
                        'Accept',
                        style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold),
                      ),
                    ),
                  ),
                );
              }),
            const SizedBox(height: 24),
          ],
        );
      },
    );
  }

  Widget _buildMissedCallsTab(QueueProvider queueProv) {
    final missed = queueProv.getMissedCalls();

    if (missed.isEmpty) {
      return Center(
        child: Text(
          'No missed chats or calls.',
          style: TextStyle(color: Colors.white.withOpacity(0.4), fontSize: 15),
        ),
      );
    }

    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: missed.length,
      itemBuilder: (context, index) {
        final session = missed[index];
        final isVoice = session.channel == 'voice';

        return Card(
          color: const Color(0xFF1E293B),
          margin: const EdgeInsets.only(bottom: 12),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
          child: ListTile(
            leading: CircleAvatar(
              backgroundColor: Colors.redAccent.withOpacity(0.2),
              child: Icon(
                isVoice ? Icons.phone_callback : Icons.chat,
                color: Colors.redAccent,
              ),
            ),
            title: Text(
              session.customerName,
              style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold),
            ),
            subtitle: Text(
              'Missed at: ${_formatDateTime(session.startedAt)}',
              style: const TextStyle(color: Colors.white60, fontSize: 12),
            ),
            trailing: TextButton(
              onPressed: () async {
                await queueProv.fetchMessages(session.id);
                queueProv.setActiveSession(session);
                if (mounted) {
                  Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (context) => const ChatRoomScreen(),
                    ),
                  );
                }
              },
              child: const Text(
                'View Log',
                style: TextStyle(color: Color(0xFF6366F1), fontWeight: FontWeight.bold),
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildVoicemailsTab(QueueProvider queueProv) {
    final voicemails = queueProv.getVoicemails();

    if (voicemails.isEmpty) {
      return Center(
        child: Text(
          'No voicemails recorded.',
          style: TextStyle(color: Colors.white.withOpacity(0.4), fontSize: 15),
        ),
      );
    }

    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: voicemails.length,
      itemBuilder: (context, index) {
        final session = voicemails[index];

        return Card(
          color: const Color(0xFF1E293B),
          margin: const EdgeInsets.only(bottom: 12),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
          child: ListTile(
            leading: CircleAvatar(
              backgroundColor: const Color(0xFF8B5CF6).withOpacity(0.2),
              child: const Icon(
                Icons.voicemail,
                color: Color(0xFF8B5CF6),
              ),
            ),
            title: Text(
              session.customerName,
              style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold),
            ),
            subtitle: Text(
              'Recorded: ${_formatDateTime(session.startedAt)}',
              style: const TextStyle(color: Colors.white60, fontSize: 12),
            ),
            trailing: TextButton(
              onPressed: () async {
                await queueProv.fetchMessages(session.id);
                queueProv.setActiveSession(session);
                if (mounted) {
                  Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (context) => const ChatRoomScreen(),
                    ),
                  );
                }
              },
              child: const Text(
                'Play / View',
                style: TextStyle(color: Color(0xFF8B5CF6), fontWeight: FontWeight.bold),
              ),
            ),
          ),
        );
      },
    );
  }

  String _formatDateTime(DateTime dt) {
    final months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    final monthStr = months[dt.month - 1];
    final hour = dt.hour > 12 ? dt.hour - 12 : (dt.hour == 0 ? 12 : dt.hour);
    final ampm = dt.hour >= 12 ? 'PM' : 'AM';
    final minuteStr = dt.minute.toString().padLeft(2, '0');
    return '${dt.day} $monthStr, $hour:$minuteStr $ampm';
  }
}
