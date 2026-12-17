import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  LuArrowLeft,
  LuCopy,
  LuPlay,
  LuSquare,
  LuUsers,
  LuWifi,
  LuWifiOff,
} from 'react-icons/lu';
import ThemeToggle from '../../components/ThemeToggle';
import CharAvatar from '../../components/Cards/CharAvatar';
import Modal from '../../components/Modal';
import SharedCodeEditor from '../../components/Editor/SharedCodeEditor';
import SessionChatPanel from '../../components/Chat/SessionChatPanel';
import VideoCallPanel from '../../components/Video/VideoCallPanel';
import { useUser } from '../../context/UserContext';
import { createAuthenticatedSocket } from '../../lib/socket';
import axiosInstance from '../../utils/axiosInstance';
import { API_PATHS } from '../../utils/apiPaths';

const STATUS_STYLES = {
  waiting: 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
  active: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
  ended: 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
};

export default function SessionRoom() {
  const { roomCode } = useParams();
  const navigate = useNavigate();
  const { user } = useUser();

  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [code, setCode] = useState('');
  const [language, setLanguage] = useState('javascript');
  const [socket, setSocket] = useState(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [onlineParticipants, setOnlineParticipants] = useState([]);
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [endedSummary, setEndedSummary] = useState(null);

  const socketRef = useRef(null);
  const isRemoteUpdateRef = useRef(false);
  const latestCodeRef = useRef('');

  useEffect(() => {
    latestCodeRef.current = code;
  }, [code]);

  const fetchChatHistory = useCallback(async (codeToLoad) => {
    if (!codeToLoad) return;
    try {
      setLoadingMessages(true);
      const res = await axiosInstance.get(API_PATHS.SESSIONS.MESSAGES(codeToLoad));
      const fetched = res.data?.messages || [];
      setMessages((prev) => {
        const map = new Map();
        for (const m of fetched) map.set(m.id, m);
        for (const m of prev) map.set(m.id, m);
        return Array.from(map.values()).sort(
          (a, b) => new Date(a.created_at) - new Date(b.created_at)
        );
      });
    } catch {
      // Ignore silent history fetch errors if unauthorized
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  const loadSession = useCallback(async () => {
    try {
      setLoading(true);
      setErrorState(null);
      const res = await axiosInstance.get(API_PATHS.SESSIONS.BY_CODE(roomCode));
      let loadedSession = res.data?.session;

      if (res.data?.canJoin && user?.role === 'student') {
        const joinRes = await axiosInstance.post(API_PATHS.SESSIONS.JOIN(roomCode));
        loadedSession = joinRes.data?.session;
        toast.success('Joined session!');
      }

      setSession(loadedSession);
      setCode(loadedSession?.code_content || '');
      setLanguage(loadedSession?.language || 'javascript');
    } catch (err) {
      const status = err.response?.status;
      const codeErr = err.response?.data?.code;
      const message = err.response?.data?.message;

      if (status === 404 || codeErr === 'NOT_FOUND') {
        setErrorState({
          code: 'NOT_FOUND',
          title: 'Session Not Found',
          message: 'This room code does not exist or may have been deleted.',
        });
      } else if (status === 409 || codeErr === 'ROOM_FULL') {
        setErrorState({
          code: 'ROOM_FULL',
          title: 'Session Room Is Full',
          message: message || 'This 1-on-1 session already has both participants.',
        });
      } else {
        setErrorState({
          code: codeErr || 'ACCESS_DENIED',
          title: 'Unable to Enter Session',
          message: message || 'You do not have permission to access this room.',
        });
      }
    } finally {
      setLoading(false);
    }
  }, [roomCode, user?.role]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  // Hydrate persisted chat history on join / refresh
  useEffect(() => {
    if (!session?.room_code) return;
    fetchChatHistory(session.room_code);
  }, [session?.room_code, fetchChatHistory]);

  // Connect Socket.io for real-time code, chat, signaling & lifecycle events
  useEffect(() => {
    if (!session?.room_code) return;

    let active = true;
    let socketInstance = null;

    const connectSocket = async () => {
      socketInstance = await createAuthenticatedSocket();
      if (!active) {
        socketInstance.disconnect();
        return;
      }

      socketRef.current = socketInstance;
      setSocket(socketInstance);

      socketInstance.on('connect', () => {
        setSocketConnected(true);
        setReconnecting(false);
        socketInstance.emit('join-session', { roomCode: session.room_code });
        fetchChatHistory(session.room_code);
      });

      socketInstance.on('disconnect', () => {
        setSocketConnected(false);
        setReconnecting(true);
      });

      socketInstance.io.on('reconnect_attempt', () => {
        setReconnecting(true);
      });

      socketInstance.on('sync-initial-state', (payload) => {
        if (typeof payload?.code === 'string' && payload.code !== latestCodeRef.current) {
          isRemoteUpdateRef.current = true;
          setCode(payload.code);
        }
        if (payload?.language) {
          setLanguage(payload.language);
        }
        if (payload?.status) {
          setSession((prev) => (prev ? { ...prev, status: payload.status } : prev));
        }
        if (Array.isArray(payload?.participants)) {
          setOnlineParticipants(payload.participants);
        }
      });

      socketInstance.on('code-change', ({ code: remoteCode }) => {
        if (typeof remoteCode === 'string' && remoteCode !== latestCodeRef.current) {
          isRemoteUpdateRef.current = true;
          setCode(remoteCode);
        }
      });

      socketInstance.on('language-change', ({ language: remoteLang }) => {
        if (remoteLang) {
          setLanguage(remoteLang);
          toast(`Language switched to ${remoteLang}`, { icon: '💻' });
        }
      });

      socketInstance.on('participant-joined', ({ user: joinedUser, participants }) => {
        if (Array.isArray(participants)) {
          setOnlineParticipants(participants);
        }
        if (joinedUser?.id && joinedUser.id !== user?.id) {
          toast.success(`${joinedUser.full_name} joined the room`);
          axiosInstance
            .get(API_PATHS.SESSIONS.BY_CODE(session.room_code))
            .then((res) => {
              if (res.data?.session) setSession(res.data.session);
            })
            .catch(() => {});
        }
      });

      socketInstance.on('participant-left', ({ user: leftUser, participants }) => {
        if (Array.isArray(participants)) {
          setOnlineParticipants(participants);
        }
        if (leftUser?.id && leftUser.id !== user?.id) {
          toast(`${leftUser.full_name} left the room`);
        }
      });

      socketInstance.on('session-started', ({ session: updatedSession }) => {
        if (updatedSession) {
          setSession((prev) => ({ ...(prev || {}), ...updatedSession }));
        }
      });

      socketInstance.on('session-ended', ({ session: endedSession, reason }) => {
        setSession((prev) => ({
          ...(prev || {}),
          ...(endedSession || {}),
          status: 'ended',
        }));
        setEndedSummary({
          reason: reason || 'Mentor ended the session',
          endedAt: endedSession?.ended_at || new Date().toISOString(),
        });
        toast(reason || 'Session has ended');
      });

      socketInstance.on('session-error', ({ message }) => {
        if (message) toast.error(message);
      });

      socketInstance.on('receive-message', ({ message }) => {
        if (!message?.id) return;
        setMessages((prev) => {
          if (prev.some((m) => m.id === message.id)) return prev;
          return [...prev, message];
        });
      });

      socketInstance.connect();
    };

    connectSocket();

    return () => {
      active = false;
      if (socketInstance) {
        socketInstance.emit('leave-session', { roomCode: session.room_code });
        socketInstance.disconnect();
      }
      socketRef.current = null;
      setSocket(null);
      setSocketConnected(false);
      setReconnecting(false);
    };
  }, [session?.room_code, user?.id, fetchChatHistory]);

  const handleLocalCodeChange = (nextCode) => {
    setCode(nextCode);
    if (socketRef.current?.connected && session?.room_code) {
      socketRef.current.emit('code-change', {
        roomCode: session.room_code,
        code: nextCode,
      });
    }
  };

  const handleLocalLanguageChange = (nextLanguage) => {
    setLanguage(nextLanguage);
    if (socketRef.current?.connected && session?.room_code) {
      socketRef.current.emit('language-change', {
        roomCode: session.room_code,
        language: nextLanguage,
      });
    }
  };

  const handleSendMessage = (content) => {
    if (socketRef.current?.connected && session?.room_code) {
      socketRef.current.emit('send-message', {
        roomCode: session.room_code,
        content,
      });
    }
  };

  const handleCopyInvite = async () => {
    const inviteLink = `${window.location.origin}/session/${session.room_code}`;
    try {
      await navigator.clipboard.writeText(inviteLink);
      toast.success('Invite link copied!');
    } catch {
      toast.error('Failed to copy invite link');
    }
  };

  const handleStartSession = async () => {
    setUpdatingStatus(true);
    try {
      const res = await axiosInstance.patch(API_PATHS.SESSIONS.START(session.room_code));
      setSession(res.data?.session);
      toast.success('Session started!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not start session');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleEndSession = async () => {
    setUpdatingStatus(true);
    try {
      const res = await axiosInstance.patch(API_PATHS.SESSIONS.END(session.room_code));
      const updated = res.data?.session;
      setSession(updated);
      setEndedSummary({
        reason: 'Mentor ended the session',
        endedAt: updated?.ended_at || new Date().toISOString(),
      });
      toast.success('Session ended');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not end session');
    } finally {
      setUpdatingStatus(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <div className="h-16 bg-white dark:bg-[#1a1a24] border-b border-gray-200/70 dark:border-slate-800 px-5 flex items-center justify-between animate-pulse">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-200 dark:bg-[#252532]" />
            <div className="space-y-1.5">
              <div className="h-4 w-44 rounded bg-slate-200 dark:bg-[#252532]" />
              <div className="h-3 w-32 rounded bg-slate-100 dark:bg-[#1f1f2c]" />
            </div>
          </div>
          <div className="h-8 w-28 rounded-lg bg-slate-200 dark:bg-[#252532]" />
        </div>
        <div className="flex-1 p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 animate-pulse">
          <div className="lg:col-span-8 rounded-xl bg-white dark:bg-[#1a1a24] border border-gray-200/70 dark:border-slate-800 min-h-[480px]" />
          <div className="lg:col-span-4 space-y-4">
            <div className="h-36 rounded-xl bg-white dark:bg-[#1a1a24] border border-gray-200/70 dark:border-slate-800" />
            <div className="h-52 rounded-xl bg-white dark:bg-[#1a1a24] border border-gray-200/70 dark:border-slate-800" />
            <div className="h-64 rounded-xl bg-white dark:bg-[#1a1a24] border border-gray-200/70 dark:border-slate-800" />
          </div>
        </div>
      </div>
    );
  }

  if (errorState) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="card max-w-md w-full text-center space-y-4">
          <span className="inline-block px-3 py-1 text-xs font-medium rounded-full bg-red-100 text-red-600 dark:bg-red-950/50 dark:text-red-400">
            {errorState.code}
          </span>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
            {errorState.title}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">{errorState.message}</p>
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="btn-primary max-w-xs mx-auto"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const isMentor = user?.id === session?.mentor_id;
  const onlineIds = new Set(onlineParticipants.map((p) => p.id));
  const peerId = isMentor ? session?.student_id : session?.mentor_id;
  const peerOnline = Boolean(peerId && onlineIds.has(peerId));

  // Connection status badge: Connected / Reconnecting / Peer Offline / Ended
  let connectionBadge = {
    label: 'Peer Offline',
    style: 'bg-slate-100 text-slate-600 dark:bg-[#252532] dark:text-slate-300',
    icon: <LuWifi size={12} />,
  };

  if (session?.status === 'ended') {
    connectionBadge = {
      label: 'Ended',
      style: 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
      icon: <LuWifiOff size={12} />,
    };
  } else if (!socketConnected || reconnecting) {
    connectionBadge = {
      label: 'Reconnecting...',
      style: 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 animate-pulse',
      icon: <LuWifiOff size={12} />,
    };
  } else if (peerOnline) {
    connectionBadge = {
      label: 'Connected',
      style: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
      icon: <LuWifi size={12} />,
    };
  }

  return (
    <div className="min-h-screen lg:h-screen flex flex-col">
      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#1a1a24] border-b border-gray-200/70 dark:border-slate-800 px-5 py-3 sticky top-0 z-30 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#252532] cursor-pointer"
            title="Back to Dashboard"
          >
            <LuArrowLeft />
          </button>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-semibold text-slate-900 dark:text-white">
                {session?.title}
              </h1>
              <span
                className={`px-2.5 py-0.5 text-[11px] font-medium rounded-full capitalize ${
                  STATUS_STYLES[session?.status] || STATUS_STYLES.waiting
                }`}
              >
                {session?.status}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-medium rounded-full ${connectionBadge.style}`}
              >
                {connectionBadge.icon}
                <span>{connectionBadge.label}</span>
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Room: <span className="font-mono">{session?.room_code}</span> · Language:{' '}
              <span className="capitalize">{language}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isMentor && session?.status !== 'ended' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#252532] cursor-pointer"
            >
              <LuCopy />
              <span>Copy Invite Link</span>
            </button>
          )}

          {isMentor && session?.status === 'waiting' && (
            <button
              type="button"
              disabled={updatingStatus}
              onClick={handleStartSession}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
            >
              <LuPlay />
              <span>Start Session</span>
            </button>
          )}

          {isMentor && session?.status !== 'ended' && (
            <button
              type="button"
              disabled={updatingStatus}
              onClick={handleEndSession}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 cursor-pointer"
            >
              <LuSquare className="text-[10px]" />
              <span>End Session</span>
            </button>
          )}

          <ThemeToggle />
        </div>
      </header>

      {/* Responsive Split-Pane Workspace */}
      <div className="flex-1 lg:overflow-hidden p-4 lg:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
        {/* Left Pane: Shared Monaco Code Editor */}
        <div className="lg:col-span-8 lg:h-full min-h-[480px]">
          <SharedCodeEditor
            code={code}
            language={language}
            isRemoteUpdateRef={isRemoteUpdateRef}
            onCodeChange={handleLocalCodeChange}
            onLanguageChange={handleLocalLanguageChange}
            readOnly={session?.status === 'ended'}
            socketConnected={socketConnected}
          />
        </div>

        {/* Right Pane: Participants + 1-on-1 Video Call + Session Chat */}
        <aside className="lg:col-span-4 lg:h-full lg:overflow-y-auto space-y-4 pr-0.5">
          {/* 1-on-1 Participants */}
          <div className="card space-y-3 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <LuUsers className="text-[#875cf5]" />
              <span>1-on-1 Participants</span>
            </div>

            <div className="space-y-2">
              <ParticipantRow
                name={session?.mentor?.full_name || 'Mentor'}
                role="mentor"
                online={onlineIds.has(session?.mentor_id)}
              />
              {session?.student ? (
                <ParticipantRow
                  name={session.student.full_name}
                  role="student"
                  online={onlineIds.has(session?.student_id)}
                />
              ) : (
                <div className="p-2.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400 text-center">
                  Waiting for student to join via invite link...
                </div>
              )}
            </div>
          </div>

          {/* 1-on-1 WebRTC Video Call */}
          <VideoCallPanel
            socket={socket}
            roomCode={session?.room_code}
            userRole={user?.role}
            userName={user?.full_name}
            peerName={
              isMentor
                ? session?.student?.full_name || 'Student'
                : session?.mentor?.full_name || 'Mentor'
            }
            readOnly={session?.status === 'ended'}
          />

          {/* Session Chat Panel */}
          <SessionChatPanel
            messages={messages}
            currentUserId={user?.id}
            onSendMessage={handleSendMessage}
            loadingHistory={loadingMessages}
            readOnly={session?.status === 'ended'}
            socketConnected={socketConnected}
          />
        </aside>
      </div>

      {/* Session Ended Summary Modal */}
      <Modal
        isOpen={Boolean(endedSummary)}
        onClose={() => setEndedSummary(null)}
        title="Session Ended"
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#252532] space-y-1.5 text-sm">
            <p className="font-medium text-slate-900 dark:text-white">{session?.title}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{endedSummary?.reason}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Mentor: <span className="font-medium">{session?.mentor?.full_name}</span>
              {session?.student?.full_name && (
                <>
                  {' · '}Student: <span className="font-medium">{session.student.full_name}</span>
                </>
              )}
            </p>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Code editing, chat, and video calling are now locked in read-only mode. You can stay to
            copy the final code or return to your dashboard.
          </p>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setEndedSummary(null)}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#252532] cursor-pointer"
            >
              Review Read-Only
            </button>
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-[#875cf5] text-white hover:bg-[#7546eb] cursor-pointer"
            >
              Return to Dashboard
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function ParticipantRow({ name, role, online }) {
  return (
    <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-[#252532]">
      <div className="flex items-center gap-2.5">
        <div className="relative">
          <CharAvatar fullName={name} width="w-8" height="h-8" style="text-xs" />
          <span
            title={online ? 'Online in room' : 'Offline'}
            className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-[#252532] ${
              online ? 'bg-emerald-500' : 'bg-slate-400'
            }`}
          />
        </div>
        <span className="text-sm font-medium text-slate-900 dark:text-white">{name}</span>
      </div>
      <span className="px-2 py-0.5 text-[11px] font-medium rounded-full capitalize bg-purple-100 text-[#875cf5] dark:bg-[#2a2040] dark:text-purple-300">
        {role}
      </span>
    </div>
  );
}
