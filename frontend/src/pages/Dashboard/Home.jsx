import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  LuCircleCheck,
  LuClock,
  LuCopy,
  LuExternalLink,
  LuLayers,
  LuLogIn,
  LuPlus,
  LuSquare,
} from 'react-icons/lu';
import DashboardLayout from '../../components/layouts/DashboardLayout';
import InfoCard from '../../components/Cards/InfoCard';
import CreateSessionModal from '../../components/Sessions/CreateSessionModal';
import { useUser } from '../../context/UserContext';
import axiosInstance from '../../utils/axiosInstance';
import { API_PATHS } from '../../utils/apiPaths';

const STATUS_STYLES = {
  waiting: 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
  active: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
  ended: 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
};

function extractRoomCode(input) {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/\/session\/([A-Za-z0-9_-]+)/i);
  if (match?.[1]) return match[1].toUpperCase();
  return trimmed.replace(/[^A-Za-z0-9_-]/g, '').toUpperCase();
}

export default function Home() {
  const { user } = useUser();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const isMentor = user?.role === 'mentor';

  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const [joinInput, setJoinInput] = useState('');
  const [joining, setJoining] = useState(false);

  const fetchSessions = useCallback(async () => {
    try {
      setLoading(true);
      const url =
        statusFilter === 'all'
          ? API_PATHS.SESSIONS.LIST
          : `${API_PATHS.SESSIONS.LIST}?status=${statusFilter}`;
      const res = await axiosInstance.get(url);
      setSessions(res.data?.sessions || []);
    } catch {
      toast.error('Failed to load sessions');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  useEffect(() => {
    if (isMentor && searchParams.get('action') === 'create') {
      setIsCreateOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [isMentor, searchParams, setSearchParams]);

  const handleCopyInvite = async (roomCode) => {
    const inviteLink = `${window.location.origin}/session/${roomCode}`;
    try {
      await navigator.clipboard.writeText(inviteLink);
      toast.success('Invite link copied!');
    } catch {
      toast.error('Could not copy link');
    }
  };

  const handleEndSession = async (roomCode) => {
    try {
      await axiosInstance.patch(API_PATHS.SESSIONS.END(roomCode));
      toast.success('Session ended');
      fetchSessions();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to end session');
    }
  };

  const handleStudentJoin = async (e) => {
    e.preventDefault();
    const roomCode = extractRoomCode(joinInput);
    if (!roomCode) {
      toast.error('Please enter a valid room code or invite link.');
      return;
    }

    setJoining(true);
    try {
      await axiosInstance.post(API_PATHS.SESSIONS.JOIN(roomCode));
      toast.success('Joined session!');
      navigate(`/session/${roomCode}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to join session.');
    } finally {
      setJoining(false);
    }
  };

  const totalCount = sessions.length;
  const activeCount = sessions.filter((s) => s.status === 'active').length;
  const waitingOrEndedCount = isMentor
    ? sessions.filter((s) => s.status === 'waiting').length
    : sessions.filter((s) => s.status === 'ended').length;

  const filterTabs = isMentor
    ? ['all', 'waiting', 'active', 'ended']
    : ['all', 'active', 'ended'];

  return (
    <DashboardLayout activeMenu="Dashboard">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">
              {isMentor ? 'Mentor Dashboard' : 'Student Dashboard'}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              {isMentor
                ? 'Create 1-on-1 coding sessions and share invite links with students.'
                : 'Join a live session with your mentor using an invite link or room code.'}
            </p>
          </div>

          {isMentor && (
            <button
              type="button"
              onClick={() => setIsCreateOpen(true)}
              className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg text-white bg-[#875cf5] hover:bg-[#7546eb] shadow-md shadow-purple-500/15 cursor-pointer transition-colors"
            >
              <LuPlus className="text-lg" />
              <span>Create Session</span>
            </button>
          )}
        </div>

        {/* Summary InfoCards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <InfoCard
            icon={<LuLayers />}
            label={statusFilter === 'all' ? 'Total Sessions' : 'Filtered Sessions'}
            value={totalCount}
            color="bg-[#875cf5]"
          />
          <InfoCard
            icon={<LuCircleCheck />}
            label="Active Sessions"
            value={activeCount}
            color="bg-emerald-500"
          />
          <InfoCard
            icon={<LuClock />}
            label={isMentor ? 'Waiting for Student' : 'Completed Sessions'}
            value={waitingOrEndedCount}
            color="bg-amber-500"
          />
        </div>

        {/* Student Join Card */}
        {!isMentor && (
          <div className="card">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
              Join a Mentorship Session
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Paste the invite link or 8-character room code shared by your mentor.
            </p>
            <form onSubmit={handleStudentJoin} className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value)}
                placeholder="e.g. A1B2C3D4 or http://localhost:5173/session/A1B2C3D4"
                className="flex-1 text-sm text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-[#252532] rounded-lg px-4 py-3 border border-slate-200 dark:border-slate-700/60 outline-none focus:border-[#875cf5]"
              />
              <button
                type="submit"
                disabled={joining}
                className="flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium rounded-lg text-white bg-[#875cf5] hover:bg-[#7546eb] disabled:opacity-60 cursor-pointer transition-colors"
              >
                <LuLogIn className="text-lg" />
                <span>{joining ? 'Joining...' : 'Join Room'}</span>
              </button>
            </form>
          </div>
        )}

        {/* Sessions List */}
        <div className="card space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Your Sessions
            </h2>

            <div className="flex items-center gap-2">
              {filterTabs.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg capitalize cursor-pointer transition-colors ${
                    statusFilter === tab
                      ? 'bg-[#875cf5] text-white'
                      : 'bg-slate-100 dark:bg-[#252532] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="space-y-4 py-2">
              {[1, 2, 3].map((row) => (
                <div
                  key={row}
                  className="animate-pulse flex flex-col md:flex-row md:items-center justify-between gap-4 py-3 border-b last:border-b-0 border-gray-200/70 dark:border-slate-800"
                >
                  <div className="space-y-2 flex-1">
                    <div className="h-4 w-48 rounded bg-slate-200 dark:bg-[#252532]" />
                    <div className="h-3 w-64 rounded bg-slate-100 dark:bg-[#1f1f2c]" />
                  </div>
                  <div className="flex gap-2">
                    <div className="h-7 w-20 rounded-lg bg-slate-200 dark:bg-[#252532]" />
                    <div className="h-7 w-24 rounded-lg bg-slate-200 dark:bg-[#252532]" />
                  </div>
                </div>
              ))}
            </div>
          ) : sessions.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-2 rounded-xl bg-slate-50/70 dark:bg-[#14141c] border border-dashed border-slate-200 dark:border-slate-800">
              <LuLayers className="text-3xl text-[#875cf5] mx-auto" />
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                No sessions found
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isMentor
                  ? 'Click "Create Session" to start your first 1-on-1 room.'
                  : 'Enter a room code or invite link above to join one.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-200/70 dark:divide-slate-800">
              {sessions.map((session) => (
                <div
                  key={session.id}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {session.title}
                      </h3>
                      <span
                        className={`px-2.5 py-0.5 text-[11px] font-medium rounded-full capitalize ${
                          STATUS_STYLES[session.status] || STATUS_STYLES.waiting
                        }`}
                      >
                        {session.status}
                      </span>
                      <span className="px-2 py-0.5 text-[11px] font-mono rounded bg-slate-100 dark:bg-[#252532] text-slate-600 dark:text-slate-300">
                        {session.room_code}
                      </span>
                    </div>

                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Language: <span className="capitalize font-medium">{session.language}</span>
                      {' · '}
                      {isMentor
                        ? `Student: ${session.student?.full_name || 'Not joined yet'}`
                        : `Mentor: ${session.mentor?.full_name || 'Mentor'}`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isMentor && session.status !== 'ended' && (
                      <button
                        type="button"
                        onClick={() => handleCopyInvite(session.room_code)}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#252532] cursor-pointer"
                      >
                        <LuCopy />
                        <span>Copy Link</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => navigate(`/session/${session.room_code}`)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-white bg-[#875cf5] hover:bg-[#7546eb] cursor-pointer"
                    >
                      <LuExternalLink />
                      <span>{session.status === 'ended' ? 'View' : 'Enter Room'}</span>
                    </button>

                    {isMentor && session.status !== 'ended' && (
                      <button
                        type="button"
                        onClick={() => handleEndSession(session.room_code)}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                      >
                        <LuSquare className="text-[10px]" />
                        <span>End</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {isMentor && (
        <CreateSessionModal
          isOpen={isCreateOpen}
          onClose={() => setIsCreateOpen(false)}
          onCreated={(created) => {
            if (created) {
              setSessions((prev) => [created, ...prev]);
            } else {
              fetchSessions();
            }
          }}
        />
      )}
    </DashboardLayout>
  );
}
