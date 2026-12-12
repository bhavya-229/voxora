import 'package:flutter_webrtc/flutter_webrtc.dart';

class WebRTCService {
  RTCPeerConnection? _peerConnection;
  MediaStream? _localStream;
  MediaStream? _remoteStream;

  // Configuration map for ICE servers
  final Map<String, dynamic> _iceServersConfiguration = {
    'iceServers': [
      {'urls': 'stun:stun.l.google.com:19302'},
    ]
  };

  final Map<String, dynamic> _sdpConstraints = {
    'mandatory': {
      'OfferToReceiveAudio': true,
      'OfferToReceiveVideo': false,
    },
    'optional': [],
  };

  RTCPeerConnection? get peerConnection => _peerConnection;
  MediaStream? get localStream => _localStream;
  MediaStream? get remoteStream => _remoteStream;

  // Callbacks
  Function(RTCIceCandidate candidate)? onIceCandidate;
  Function(RTCIceConnectionState state)? onIceConnectionStateChange;
  Function(MediaStream stream)? onRemoteStreamAdded;

  Future<void> initializeCall() async {
    // Close existing connection if any
    await dispose();

    // Create RTCPeerConnection
    _peerConnection = await createPeerConnection(_iceServersConfiguration, _sdpConstraints);

    // Setup candidate listener
    _peerConnection!.onIceCandidate = (RTCIceCandidate candidate) {
      if (onIceCandidate != null) {
        onIceCandidate!(candidate);
      }
    };

    // Connection state state changes
    _peerConnection!.onIceConnectionState = (RTCIceConnectionState state) {
      if (onIceConnectionStateChange != null) {
        onIceConnectionStateChange!(state);
      }
    };

    // Receive remote tracks/streams
    _peerConnection!.onAddStream = (MediaStream stream) {
      _remoteStream = stream;
      if (onRemoteStreamAdded != null) {
        onRemoteStreamAdded!(stream);
      }
    };

    _peerConnection!.onTrack = (RTCTrackEvent event) {
      if (event.streams.isNotEmpty) {
        _remoteStream = event.streams[0];
        if (onRemoteStreamAdded != null) {
          onRemoteStreamAdded!(event.streams[0]);
        }
      }
    };

    // Capture Local Audio (Microphone)
    final Map<String, dynamic> mediaConstraints = {
      'audio': true,
      'video': false,
    };

    _localStream = await navigator.mediaDevices.getUserMedia(mediaConstraints);
    
    // Add tracks to connection
    _localStream!.getTracks().forEach((track) {
      _peerConnection!.addTrack(track, _localStream!);
    });
  }

  // Create an Offer SDP
  Future<RTCSessionDescription> createOffer() async {
    if (_peerConnection == null) throw Exception("WebRTC peer connection not initialized");

    RTCSessionDescription offer = await _peerConnection!.createOffer(_sdpConstraints);
    await _peerConnection!.setLocalDescription(offer);
    return offer;
  }

  // Create an Answer SDP (if remote initiated)
  Future<RTCSessionDescription> createAnswer() async {
    if (_peerConnection == null) throw Exception("WebRTC peer connection not initialized");

    RTCSessionDescription answer = await _peerConnection!.createAnswer(_sdpConstraints);
    await _peerConnection!.setLocalDescription(answer);
    return answer;
  }

  // Handle remote Answer
  Future<void> handleRemoteAnswer(String sdp) async {
    if (_peerConnection == null) return;
    RTCSessionDescription description = RTCSessionDescription(sdp, 'answer');
    await _peerConnection!.setRemoteDescription(description);
  }

  // Handle remote Offer
  Future<void> handleRemoteOffer(String sdp) async {
    if (_peerConnection == null) return;
    RTCSessionDescription description = RTCSessionDescription(sdp, 'offer');
    await _peerConnection!.setRemoteDescription(description);
  }

  // Add remote ICE Candidate
  Future<void> addIceCandidate(Map<String, dynamic> candidateMap) async {
    if (_peerConnection == null) return;
    
    RTCIceCandidate candidate = RTCIceCandidate(
      candidateMap['candidate'],
      candidateMap['sdpMid'],
      candidateMap['sdpMLineIndex'],
    );
    await _peerConnection!.addCandidate(candidate);
  }

  // Clean up resources
  Future<void> dispose() async {
    _localStream?.getTracks().forEach((track) async {
      await track.stop();
    });
    await _localStream?.dispose();
    _localStream = null;

    await _peerConnection?.close();
    await _peerConnection?.dispose();
    _peerConnection = null;

    _remoteStream = null;
  }
}
