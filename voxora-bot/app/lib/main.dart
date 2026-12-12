import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'providers/auth_provider.dart';
import 'providers/queue_provider.dart';
import 'providers/call_provider.dart';
import 'services/api_service.dart';
import 'services/socket_service.dart';
import 'services/webrtc_service.dart';
import 'views/login_screen.dart';
import 'views/queue_screen.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();

  // Define backend URL (update with your actual backend host)
  const String backendBaseUrl = "http://159.65.147.176:3001"; // Default emulator loopback to local server

  // Initialize Core Services
  final apiService = ApiService(baseUrl: backendBaseUrl);
  final socketService = SocketService();
  final webrtcService = WebRTCService();

  runApp(
    MultiProvider(
      providers: [
        ChangeNotifierProvider(
          create: (_) => AuthProvider(apiService: apiService)..checkAuth(),
        ),
        ChangeNotifierProvider(
          create: (_) => QueueProvider(apiService: apiService, socketService: socketService),
        ),
        ChangeNotifierProvider(
          create: (_) => CallProvider(webrtcService: webrtcService, socketService: socketService),
        ),
      ],
      child: const MyApp(),
    ),
  );
}

class MyApp extends StatelessWidget {
  const MyApp({super.key});

  @override
  Widget build(BuildContext context) {
    final authProvider = Provider.of<AuthProvider>(context);

    return MaterialApp(
      title: 'LiveChat Agent Support',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        brightness: Brightness.dark,
        primaryColor: const Color(0xFFFF5A5F),
        scaffoldBackgroundColor: const Color(0xFF0F172A),
        colorScheme: const ColorScheme.dark(
          primary: Color(0xFFFF5A5F),
          secondary: Color(0xFF6366F1),
          surface: Color(0xFF1E293B),
        ),
        useMaterial3: true,
      ),
      home: authProvider.isLoading
          ? const Scaffold(
              body: Center(
                child: CircularProgressIndicator(color: Color(0xFFFF5A5F)),
              ),
            )
          : authProvider.isAuthenticated
              ? const QueueScreen()
              : const LoginScreen(),
    );
  }
}
