import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import {
  LuMic,
  LuMicOff,
  LuPhoneCall,
  LuPhoneOff,
  LuRefreshCw,
  LuVideo,
  LuVideoOff,
} from 'react-icons/lu';
import CharAvatar from '../Cards/CharAvatar';

const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export default function VideoCallPanel({
  socket,
  roomCode,
  userRole,
  userName,
  peerName,
  readOnly = false,
}) {
  const [inCall, setInCall] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [peerInCall, setPeerInCall] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [hasAudioTrack, setHasAudioTrack] = useState(false);
  const [hasVideoTrack, setHasVideoTrack] = useState(false);
  const [mediaError, setMediaError] = useState('');
  const [peerMediaState, setPeerMediaState] = useState({
    audioEnabled: true,
    videoEnabled: true,
  });

  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const pendingIceRef = useRef([]);
  const inCallRef = useRef(false);

  useEffect(() => {
    inCallRef.current = inCall;
  }, [inCall]);

  useEffect(() => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = localStream || null;
    }
  }, [localStream, inCall]);

  useEffect(() => {
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStream || null;
    }
  }, [remoteStream, inCall, peerInCall]);

  const closePeerConnection = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    pendingIceRef.current = [];
    setRemoteStream(null);
    setPeerInCall(false);
  }, []);

  const stopLocalMedia = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }
    setLocalStream(null);
    setHasAudioTrack(false);
    setHasVideoTrack(false);
  }, []);

  const createPeerConnection = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    pendingIceRef.current = [];

    const pc = new RTCPeerConnection(ICE_CONFIG);

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current);
      });
    } else {
      // Receive-only fallback when local mic/camera is denied or unavailable
      pc.addTransceiver('audio', { direction: 'recvonly' });
      pc.addTransceiver('video', { direction: 'recvonly' });
    }

    pc.onicecandidate = (event) => {
      if (event.candidate && socket?.connected && roomCode) {
        socket.emit('webrtc-ice-candidate', {
          roomCode,
          candidate: event.candidate,
        });
      }
    };

    pc.ontrack = (event) => {
      const [stream] = event.streams;
      if (stream) {
        setRemoteStream(stream);
        setPeerInCall(true);
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        setPeerInCall(true);
      } else if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        setPeerInCall(false);
      }
    };

    pcRef.current = pc;
    return pc;
  }, [socket, roomCode]);

  const flushPendingIce = useCallback(async (pc) => {
    while (pendingIceRef.current.length > 0) {
      const candidate = pendingIceRef.current.shift();
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // Ignore stale ICE candidates during renegotiation
      }
    }
  }, []);

  const requestLocalMedia = useCallback(async () => {
    if (!navigator?.mediaDevices?.getUserMedia) {
      setMediaError('Camera/microphone API is unavailable in this browser.');
      return { stream: null, audio: false, video: false };
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      setMediaError('');
      return { stream, audio: true, video: true };
    } catch {
      try {
        const audioOnlyStream = await navigator.mediaDevices.getUserMedia({
          video: false,
          audio: true,
        });
        setMediaError('Camera unavailable or blocked — joined with audio only.');
        return { stream: audioOnlyStream, audio: true, video: false };
      } catch {
        setMediaError(
          'Camera & microphone access denied or unavailable. You can still receive your peer’s call.'
        );
        return { stream: null, audio: false, video: false };
      }
    }
  }, []);

  const handleJoinCall = async () => {
    if (readOnly || !socket?.connected || connecting) return;

    setConnecting(true);
    stopLocalMedia();
    closePeerConnection();

    const { stream, audio, video } = await requestLocalMedia();
    localStreamRef.current = stream;
    setLocalStream(stream);
    setHasAudioTrack(audio);
    setHasVideoTrack(video);
    setAudioEnabled(audio);
    setVideoEnabled(video);
    setInCall(true);
    inCallRef.current = true;
    setConnecting(false);

    socket.emit('webrtc-ready', { roomCode });
    socket.emit('media-state-change', {
      roomCode,
      audioEnabled: audio,
      videoEnabled: video,
    });
  };

  const handleLeaveCall = useCallback(
    (notifyPeer = true) => {
      closePeerConnection();
      stopLocalMedia();
      setInCall(false);
      inCallRef.current = false;
      setMediaError('');
      if (notifyPeer && socket?.connected && roomCode) {
        socket.emit('webrtc-leave', { roomCode });
      }
    },
    [closePeerConnection, stopLocalMedia, socket, roomCode]
  );

  const handleToggleAudio = () => {
    if (!localStreamRef.current) return;
    const nextState = !audioEnabled;
    localStreamRef.current.getAudioTracks().forEach((track) => {
      track.enabled = nextState;
    });
    setAudioEnabled(nextState);
    socket?.emit('media-state-change', {
      roomCode,
      audioEnabled: nextState,
      videoEnabled,
    });
  };

  const handleToggleVideo = () => {
    if (!localStreamRef.current) return;
    const nextState = !videoEnabled;
    localStreamRef.current.getVideoTracks().forEach((track) => {
      track.enabled = nextState;
    });
    setVideoEnabled(nextState);
    socket?.emit('media-state-change', {
      roomCode,
      audioEnabled,
      videoEnabled: nextState,
    });
  };

  // Wire Socket.io WebRTC signaling handlers
  useEffect(() => {
    if (!socket) return;

    const onReady = async () => {
      if (!inCallRef.current) return;

      if (userRole === 'mentor') {
        try {
          const pc = createPeerConnection();
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit('webrtc-offer', { roomCode, offer });
        } catch {
          toast.error('Failed to initiate video call');
        }
      } else {
        // Student signals back readiness so Mentor initiates the offer without glare
        socket.emit('webrtc-ready', { roomCode });
      }
    };

    const onOffer = async ({ offer }) => {
      if (!inCallRef.current || !offer) return;
      try {
        const pc = createPeerConnection();
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        await flushPendingIce(pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('webrtc-answer', { roomCode, answer });
      } catch {
        toast.error('Failed to answer video call');
      }
    };

    const onAnswer = async ({ answer }) => {
      const pc = pcRef.current;
      if (!pc || !answer) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(answer));
        await flushPendingIce(pc);
      } catch {
        // Ignore unexpected answer state
      }
    };

    const onIceCandidate = async ({ candidate }) => {
      if (!candidate) return;
      const pc = pcRef.current;
      if (pc && pc.remoteDescription) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch {
          // Ignore stale ICE candidate
        }
      } else {
        pendingIceRef.current.push(candidate);
      }
    };

    const onMediaStateChange = ({ audioEnabled: remoteAudio, videoEnabled: remoteVideo }) => {
      setPeerMediaState({
        audioEnabled: Boolean(remoteAudio),
        videoEnabled: Boolean(remoteVideo),
      });
    };

    const onPeerLeave = () => {
      closePeerConnection();
      toast(`${peerName || 'Peer'} left the video call`);
    };

    const onParticipantLeft = () => {
      closePeerConnection();
    };

    const onSocketReconnect = () => {
      if (inCallRef.current && roomCode) {
        socket.emit('webrtc-ready', { roomCode });
        socket.emit('media-state-change', {
          roomCode,
          audioEnabled: Boolean(localStreamRef.current?.getAudioTracks().some((t) => t.enabled)),
          videoEnabled: Boolean(localStreamRef.current?.getVideoTracks().some((t) => t.enabled)),
        });
      }
    };

    socket.on('connect', onSocketReconnect);
    socket.on('webrtc-ready', onReady);
    socket.on('webrtc-offer', onOffer);
    socket.on('webrtc-answer', onAnswer);
    socket.on('webrtc-ice-candidate', onIceCandidate);
    socket.on('media-state-change', onMediaStateChange);
    socket.on('webrtc-leave', onPeerLeave);
    socket.on('participant-left', onParticipantLeft);

    return () => {
      socket.off('connect', onSocketReconnect);
      socket.off('webrtc-ready', onReady);
      socket.off('webrtc-offer', onOffer);
      socket.off('webrtc-answer', onAnswer);
      socket.off('webrtc-ice-candidate', onIceCandidate);
      socket.off('media-state-change', onMediaStateChange);
      socket.off('webrtc-leave', onPeerLeave);
      socket.off('participant-left', onParticipantLeft);
    };
  }, [socket, roomCode, userRole, peerName, createPeerConnection, flushPendingIce, closePeerConnection]);

  // Clean up tracks & peer connection when session ends or component unmounts
  useEffect(() => {
    if (readOnly && inCallRef.current) {
      handleLeaveCall(false);
    }
  }, [readOnly, handleLeaveCall]);

  useEffect(() => {
    return () => {
      closePeerConnection();
      stopLocalMedia();
    };
  }, [closePeerConnection, stopLocalMedia]);

  return (
    <div className="card p-0 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200/70 dark:border-slate-800">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          <LuVideo className="text-[#875cf5] text-base" />
          <span>1-on-1 Video Call</span>
        </div>
        <span
          className={`px-2 py-0.5 text-[11px] font-medium rounded-full ${
            inCall
              ? peerInCall
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                : 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
              : 'bg-slate-100 text-slate-600 dark:bg-[#252532] dark:text-slate-400'
          }`}
        >
          {inCall ? (peerInCall ? 'Connected' : 'Waiting for peer') : 'Idle'}
        </span>
      </div>

      {/* Video Stage */}
      <div className="p-3 space-y-3">
        {!inCall ? (
          <div className="py-7 px-4 rounded-xl bg-slate-50 dark:bg-[#14141c] border border-dashed border-slate-200 dark:border-slate-800 text-center space-y-3">
            <LuVideo className="text-3xl text-[#875cf5] mx-auto" />
            <div>
              <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                Ready for face-to-face mentoring?
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Start a 1-on-1 WebRTC video &amp; audio call inside this room.
              </p>
            </div>
            <button
              type="button"
              disabled={readOnly || !socket?.connected || connecting}
              onClick={handleJoinCall}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-[#875cf5] text-white hover:bg-[#7546eb] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <LuPhoneCall size={14} />
              <span>{connecting ? 'Starting...' : readOnly ? 'Session Ended' : 'Join Call'}</span>
            </button>
          </div>
        ) : (
          <>
            {mediaError && (
              <div className="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-[11px] text-amber-800 dark:text-amber-300">
                <span>{mediaError}</span>
                <button
                  type="button"
                  onClick={handleJoinCall}
                  title="Retry camera/mic"
                  className="shrink-0 p-1 rounded hover:bg-amber-100 dark:hover:bg-amber-900/40 cursor-pointer"
                >
                  <LuRefreshCw size={13} />
                </button>
              </div>
            )}

            {/* Remote Video Tile + Local PiP */}
            <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-slate-900 border border-slate-800">
              {remoteStream && peerMediaState.videoEnabled ? (
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-300">
                  {remoteStream && <video ref={remoteVideoRef} autoPlay playsInline className="hidden" />}
                  <CharAvatar
                    fullName={peerName || 'Peer'}
                    width="w-12"
                    height="h-12"
                    style="text-base"
                  />
                  <span className="text-xs text-slate-400">
                    {peerInCall
                      ? `${peerName || 'Peer'} turned off camera`
                      : `Waiting for ${peerName || 'peer'} to join call...`}
                  </span>
                </div>
              )}

              {/* Remote Name & Synced Mic/Cam Indicators */}
              <div className="absolute bottom-2 left-2 flex items-center gap-1.5 px-2 py-1 rounded-md bg-black/60 text-white text-[11px]">
                <span className="truncate max-w-[110px]">{peerName || 'Peer'}</span>
                {peerInCall && (
                  <>
                    {!peerMediaState.audioEnabled && <LuMicOff size={12} className="text-red-400" />}
                    {!peerMediaState.videoEnabled && (
                      <LuVideoOff size={12} className="text-red-400" />
                    )}
                  </>
                )}
              </div>

              {/* Local Picture-in-Picture Tile */}
              <div className="absolute bottom-2 right-2 w-24 aspect-video rounded-lg overflow-hidden bg-slate-800 border border-slate-600 shadow-lg">
                {localStream && videoEnabled ? (
                  <video
                    ref={localVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className="w-full h-full object-cover scale-x-[-1]"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-slate-800">
                    <CharAvatar
                      fullName={userName || 'You'}
                      width="w-7"
                      height="h-7"
                      style="text-[10px]"
                    />
                  </div>
                )}
                <div className="absolute bottom-0.5 left-1 flex items-center gap-1 text-[9px] text-white/90 bg-black/50 px-1 rounded">
                  <span>You</span>
                  {!audioEnabled && <LuMicOff size={9} className="text-red-400" />}
                </div>
              </div>
            </div>

            {/* Call Controls */}
            <div className="flex items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={!hasAudioTrack}
                onClick={handleToggleAudio}
                title={audioEnabled ? 'Mute Microphone' : 'Unmute Microphone'}
                className={`p-2.5 rounded-full border cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                  audioEnabled
                    ? 'bg-slate-100 dark:bg-[#252532] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                    : 'bg-red-500 border-red-500 text-white hover:bg-red-600'
                }`}
              >
                {audioEnabled ? <LuMic size={16} /> : <LuMicOff size={16} />}
              </button>

              <button
                type="button"
                disabled={!hasVideoTrack}
                onClick={handleToggleVideo}
                title={videoEnabled ? 'Turn Camera Off' : 'Turn Camera On'}
                className={`p-2.5 rounded-full border cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                  videoEnabled
                    ? 'bg-slate-100 dark:bg-[#252532] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                    : 'bg-red-500 border-red-500 text-white hover:bg-red-600'
                }`}
              >
                {videoEnabled ? <LuVideo size={16} /> : <LuVideoOff size={16} />}
              </button>

              <button
                type="button"
                onClick={() => handleLeaveCall(true)}
                title="Leave Video Call"
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-medium cursor-pointer transition-colors"
              >
                <LuPhoneOff size={15} />
                <span>Leave</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
