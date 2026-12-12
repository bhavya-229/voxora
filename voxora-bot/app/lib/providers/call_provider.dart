import 'package:flutter/material.dart';
import 'package:flutter_webrtc/flutter_webrtc.dart';
import '../services/socket_service.dart';
import '../services/webrtc_service.dart';

class CallProvider extends ChangeNotifier {
  final WebRTCService webrtcService;
  final SocketService socketService;

  bool _isCallActive = false;
  String _callStatus = 'idle'; // 'idle', 'connecting', 'connected', 'disconnected'
  bool _isMuted = false;
  String? _activeSessionId;

  CallProvider({required this.webrtcService, required this.socketService}) {
    _setupSocketWebRTCListener();
  }

  bool get isCallActive => _isCallActive;
  String get callStatus => _callStatus;
  bool get isMuted => _isMuted;
  RTCVideoRenderer remoteRenderer = RTCVideoRenderer();

  Future<void> initRenderers() async {
    await remoteRenderer.initialize();
  }

  void _setupSocketWebRTCListener() {
    socketService.onWebRTCSignal((data) async {
      final signal = data['signal'] as Map<String, dynamic>?;
      if (signal == null) return;

      try {
        if (signal.containsKey('offer')) {
          await webrtcService.handleRemoteOffer(signal['offer']['sdp']);
          final answer = await webrtcService.createAnswer();
          if (_activeSessionId != null) {
            socketService.sendWebRTCSignal(_activeSessionId!, {
              'answer': {'sdp': answer.sdp, 'type': answer.type}
            });
          }
        } else if (signal.containsKey('answer')) {
          await webrtcService.handleRemoteAnswer(signal['answer']['sdp']);
        } else if (signal.containsKey('candidate')) {
          await webrtcService.addIceCandidate(signal['candidate']);
        }
      } catch (e) {
        print('❌ Error handling remote WebRTC signal: $e');
      }
    });
  }

  Future<void> startCall(String sessionId) async {
    _activeSessionId = sessionId;
    _callStatus = 'connecting';
    _isCallActive = true;
    _isMuted = false;
    notifyListeners();

    try {
      // Set up WebRTC callbacks
      webrtcService.onIceCandidate = (candidate) {
        socketService.sendWebRTCSignal(sessionId, {
          'candidate': {
            'candidate': candidate.candidate,
            'sdpMid': candidate.sdpMid,
            'sdpMLineIndex': candidate.sdpMLineIndex,
          }
        });
      };

      webrtcService.onIceConnectionStateChange = (state) {
        print('📞 WebRTC ICE State: $state');
        if (state == RTCIceConnectionState.RTCIceConnectionStateConnected) {
          _callStatus = 'connected';
          notifyListeners();
        } else if (state == RTCIceConnectionState.RTCIceConnectionStateDisconnected) {
          _callStatus = 'disconnected';
          notifyListeners();
        } else if (state == RTCIceConnectionState.RTCIceConnectionStateFailed ||
            state == RTCIceConnectionState.RTCIceConnectionStateClosed) {
          stopCall();
        }
      };

      webrtcService.onRemoteStreamAdded = (stream) {
        remoteRenderer.srcObject = stream;
        notifyListeners();
      };

      // Initialize connection and getUserMedia
      await webrtcService.initializeCall();

      // Create and send SDP Offer
      final offer = await webrtcService.createOffer();
      socketService.sendWebRTCSignal(sessionId, {
        'offer': {'sdp': offer.sdp, 'type': offer.type}
      });
    } catch (e) {
      print('❌ Error starting P2P call: $e');
      stopCall();
    }
  }

  void toggleMute() {
    if (webrtcService.localStream == null) return;
    _isMuted = !_isMuted;
    webrtcService.localStream!.getAudioTracks().forEach((track) {
      track.enabled = !_isMuted;
    });
    notifyListeners();
  }

  Future<void> stopCall() async {
    _callStatus = 'idle';
    _isCallActive = false;
    _isMuted = false;
    _activeSessionId = null;
    remoteRenderer.srcObject = null;
    await webrtcService.dispose();
    notifyListeners();
  }

  @override
  void dispose() {
    remoteRenderer.dispose();
    super.dispose();
  }
}
