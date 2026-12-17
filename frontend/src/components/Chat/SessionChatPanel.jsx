import { useEffect, useRef, useState } from 'react';
import { LuChevronDown, LuChevronUp, LuMessageSquare, LuSend } from 'react-icons/lu';
import CharAvatar from '../Cards/CharAvatar';

function formatMessageTime(isoString) {
  if (!isoString) return '';
  try {
    return new Date(isoString).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export default function SessionChatPanel({
  messages,
  currentUserId,
  onSendMessage,
  loadingHistory = false,
  readOnly = false,
  socketConnected = false,
}) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [draft, setDraft] = useState('');

  const bottomRef = useRef(null);
  const prevCountRef = useRef(messages.length);

  // Track unread count when collapsed & auto-scroll when expanded
  useEffect(() => {
    const prevCount = prevCountRef.current;
    const newCount = messages.length;
    prevCountRef.current = newCount;

    if (newCount > prevCount && isCollapsed) {
      const added = messages.slice(prevCount);
      const unreadAdds = added.filter(
        (m) => m.message_type === 'user' && m.sender_id !== currentUserId
      ).length;
      if (unreadAdds > 0) {
        setUnreadCount((c) => c + unreadAdds);
      }
    }

    if (!isCollapsed) {
      setUnreadCount(0);
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isCollapsed, currentUserId]);

  const handleToggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      if (!next) {
        setUnreadCount(0);
      }
      return next;
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || readOnly || !socketConnected) return;
    onSendMessage?.(trimmed);
    setDraft('');
  };

  return (
    <div className="card p-0 overflow-hidden flex flex-col">
      {/* Collapsible Header */}
      <button
        type="button"
        onClick={handleToggleCollapse}
        className="w-full flex items-center justify-between px-4 py-3 border-b border-gray-200/70 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-[#222230] cursor-pointer transition-colors"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          <LuMessageSquare className="text-[#875cf5] text-base" />
          <span>Session Chat</span>
          {isCollapsed && unreadCount > 0 && (
            <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-[#875cf5] text-white">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </div>

        <span className="text-slate-500 dark:text-slate-400">
          {isCollapsed ? <LuChevronDown size={18} /> : <LuChevronUp size={18} />}
        </span>
      </button>

      {!isCollapsed && (
        <>
          {/* Messages List */}
          <div className="h-72 overflow-y-auto p-4 space-y-3 bg-slate-50/50 dark:bg-[#14141c]">
            {loadingHistory ? (
              <div className="space-y-3 py-2 animate-pulse">
                <div className="h-9 w-3/4 rounded-xl bg-slate-200 dark:bg-[#252532]" />
                <div className="h-9 w-2/3 ml-auto rounded-xl bg-purple-200/70 dark:bg-[#2a2040]" />
                <div className="h-9 w-4/5 rounded-xl bg-slate-200 dark:bg-[#252532]" />
              </div>
            ) : messages.length === 0 ? (
              <div className="h-full flex items-center justify-center text-center text-xs text-slate-400 dark:text-slate-500 px-4">
                No messages yet. Say hello to start collaborating!
              </div>
            ) : (
              messages.map((msg) => {
                if (msg.message_type === 'system') {
                  return (
                    <div key={msg.id} className="flex justify-center">
                      <span className="px-3 py-1 rounded-full text-[11px] bg-slate-200/80 dark:bg-[#252532] text-slate-600 dark:text-slate-400 text-center">
                        {msg.content} · {formatMessageTime(msg.created_at)}
                      </span>
                    </div>
                  );
                }

                const isOwn = msg.sender_id === currentUserId;

                return (
                  <div
                    key={msg.id}
                    className={`flex items-start gap-2.5 ${isOwn ? 'flex-row-reverse' : ''}`}
                  >
                    <CharAvatar
                      fullName={msg.sender_name || 'User'}
                      width="w-7"
                      height="h-7"
                      style="text-[11px] shrink-0 mt-0.5"
                    />

                    <div className={`max-w-[78%] space-y-1 ${isOwn ? 'items-end flex flex-col' : ''}`}>
                      <div
                        className={`flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 ${
                          isOwn ? 'flex-row-reverse' : ''
                        }`}
                      >
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {isOwn ? 'You' : msg.sender_name}
                        </span>
                        <span className="px-1.5 py-0.2 rounded capitalize text-[10px] bg-purple-100 text-[#875cf5] dark:bg-[#2a2040] dark:text-purple-300">
                          {msg.sender_role}
                        </span>
                        <span>{formatMessageTime(msg.created_at)}</span>
                      </div>

                      <div
                        className={`px-3 py-2 rounded-xl text-xs leading-relaxed break-words ${
                          isOwn
                            ? 'bg-[#875cf5] text-white rounded-tr-xs'
                            : 'bg-white dark:bg-[#252532] text-slate-800 dark:text-slate-100 border border-gray-200/70 dark:border-slate-700/70 rounded-tl-xs'
                        }`}
                      >
                        {msg.content}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 p-3 border-t border-gray-200/70 dark:border-slate-800 bg-white dark:bg-[#1a1a24]"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={readOnly || !socketConnected}
              placeholder={
                readOnly
                  ? 'Session ended (chat disabled)'
                  : socketConnected
                    ? 'Type a message...'
                    : 'Connecting to chat...'
              }
              className="flex-1 text-xs text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-[#252532] rounded-lg px-3 py-2.5 border border-slate-200 dark:border-slate-700/60 outline-none focus:border-[#875cf5] disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={readOnly || !socketConnected || !draft.trim()}
              aria-label="Send message"
              className="p-2.5 rounded-lg bg-[#875cf5] text-white hover:bg-[#7546eb] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <LuSend size={15} />
            </button>
          </form>
        </>
      )}
    </div>
  );
}
