import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  LuArrowLeft,
  LuCode,
  LuCopy,
  LuMessageSquare,
  LuPlay,
  LuSquare,
  LuUsers,
  LuVideo,
} from 'react-icons/lu';
import ThemeToggle from '../../components/ThemeToggle';
import CharAvatar from '../../components/Cards/CharAvatar';
import { useUser } from '../../context/UserContext';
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
  const [errorState, setErrorState] = useState(null); // { code, message }
  const [updatingStatus, setUpdatingStatus] = useState(false);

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
    } catch (err) {
      const status = err.response?.status;
      const code = err.response?.data?.code;
      const message = err.response?.data?.message;

      if (status === 404 || code === 'NOT_FOUND') {
        setErrorState({
          code: 'NOT_FOUND',
          title: 'Session Not Found',
          message: 'This room code does not exist or may have been deleted.',
        });
      } else if (status === 409 || code === 'ROOM_FULL') {
        setErrorState({
          code: 'ROOM_FULL',
          title: 'Session Room Is Full',
          message: message || 'This 1-on-1 session already has both participants.',
        });
      } else {
        setErrorState({
          code: code || 'ACCESS_DENIED',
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
      setSession(res.data?.session);
      toast.success('Session ended');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not end session');
    } finally {
      setUpdatingStatus(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 border-4 border-purple-200 border-t-[#875cf5] rounded-full animate-spin" />
        <p className="text-sm text-slate-500 dark:text-slate-400">Loading session room...</p>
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

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#1a1a24] border-b border-gray-200/70 dark:border-slate-800 px-5 py-3.5 sticky top-0 z-30">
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
            <div className="flex items-center gap-2.5">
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
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Room: <span className="font-mono">{session?.room_code}</span> · Language:{' '}
              <span className="capitalize">{session?.language}</span>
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

      {/* Main Workspace Shell */}
      <div className="flex-1 p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Editor Placeholder (Phase 4) */}
        <section className="lg:col-span-8 card flex flex-col justify-between min-h-[420px]">
          <div className="flex items-center justify-between border-b border-gray-200/70 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <LuCode className="text-[#875cf5] text-lg" />
              <span>Shared Code Editor</span>
            </div>
            <span className="text-xs px-2.5 py-1 rounded bg-slate-100 dark:bg-[#252532] text-slate-600 dark:text-slate-300 capitalize">
              {session?.language}
            </span>
          </div>

          <div className="flex-1 flex flex-col items-center justify-center text-center py-12 px-4">
            <LuCode className="text-4xl text-[#875cf5] mb-3" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Monaco Real-Time Editor (Phase 4)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mt-1">
              Session room is connected and access-verified. Live collaborative code editing via
              Socket.io will render here next.
            </p>
          </div>
        </section>

        {/* Right Sidebar: Participants + Video + Chat Shells */}
        <aside className="lg:col-span-4 space-y-5">
          {/* 1-on-1 Participants */}
          <div className="card space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <LuUsers className="text-[#875cf5]" />
              <span>1-on-1 Participants</span>
            </div>

            <div className="space-y-2.5">
              <ParticipantRow
                name={session?.mentor?.full_name || 'Mentor'}
                role="mentor"
              />
              {session?.student ? (
                <ParticipantRow
                  name={session.student.full_name}
                  role="student"
                />
              ) : (
                <div className="p-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400 text-center">
                  Waiting for student to join via invite link...
                </div>
              )}
            </div>
          </div>

          {/* Video Placeholder (Phase 6) */}
          <div className="card text-center py-8 space-y-2">
            <LuVideo className="text-3xl text-[#875cf5] mx-auto" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              1-on-1 Video Call (Phase 6)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              WebRTC audio/video controls will appear here.
            </p>
          </div>

          {/* Chat Placeholder (Phase 5) */}
          <div className="card text-center py-8 space-y-2">
            <LuMessageSquare className="text-3xl text-[#875cf5] mx-auto" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Session Chat (Phase 5)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Real-time session messages will appear here.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function ParticipantRow({ name, role }) {
  return (
    <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-[#252532]">
      <div className="flex items-center gap-2.5">
        <CharAvatar fullName={name} width="w-8" height="h-8" style="text-xs" />
        <span className="text-sm font-medium text-slate-900 dark:text-white">{name}</span>
      </div>
      <span className="px-2 py-0.5 text-[11px] font-medium rounded-full capitalize bg-purple-100 text-[#875cf5] dark:bg-[#2a2040] dark:text-purple-300">
        {role}
      </span>
    </div>
  );
}
