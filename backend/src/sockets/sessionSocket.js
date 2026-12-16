import { supabaseAdmin } from '../config/supabase.js';

// In-memory room state keyed by normalized roomCode (last-write-wins for 1-on-1 MVP)
const roomStates = new Map();

const PERSIST_DEBOUNCE_MS = 2000;
const IDLE_CHECK_INTERVAL_MS = 5 * 60 * 1000;
const IDLE_TIMEOUT_MS = Number(process.env.SESSION_IDLE_TIMEOUT_MS) || 2 * 60 * 60 * 1000;

function normalizeRoomCode(code = '') {
  return code.trim().toUpperCase();
}

async function persistRoomState(roomCode) {
  const state = roomStates.get(roomCode);
  if (!state || !state.dirty) return;

  state.dirty = false;
  if (state.saveTimer) {
    clearTimeout(state.saveTimer);
    state.saveTimer = null;
  }

  const { error } = await supabaseAdmin
    .from('sessions')
    .update({
      code_content: state.code,
      language: state.language,
      updated_at: new Date().toISOString(),
    })
    .eq('room_code', roomCode);

  if (error) {
    console.error(`Failed to persist code for room ${roomCode}:`, error.message);
    state.dirty = true;
  }
}

function schedulePersist(roomCode) {
  const state = roomStates.get(roomCode);
  if (!state) return;

  if (state.saveTimer) {
    clearTimeout(state.saveTimer);
  }
  state.saveTimer = setTimeout(() => {
    persistRoomState(roomCode);
  }, PERSIST_DEBOUNCE_MS);
}

function getParticipantsList(state) {
  if (!state) return [];
  const uniqueByUser = new Map();
  for (const participant of state.participants.values()) {
    uniqueByUser.set(participant.id, participant);
  }
  return Array.from(uniqueByUser.values());
}

function hasUserInRoom(state, userId) {
  if (!state) return false;
  for (const participant of state.participants.values()) {
    if (participant.id === userId) return true;
  }
  return false;
}

async function emitSystemMessage(io, roomCode, sessionId, content) {
  const { data: savedMessage, error } = await supabaseAdmin
    .from('messages')
    .insert({
      session_id: sessionId,
      sender_id: null,
      sender_name: 'System',
      sender_role: 'system',
      content,
      message_type: 'system',
    })
    .select('id, session_id, sender_id, sender_name, sender_role, content, message_type, created_at')
    .single();

  if (error) {
    console.error(`Failed to save system message for room ${roomCode}:`, error.message);
    return;
  }

  io.to(roomCode).emit('receive-message', { message: savedMessage });
}

async function handleLeaveRoom(io, socket, roomCode) {
  if (!roomCode) return;

  const state = roomStates.get(roomCode);
  socket.leave(roomCode);
  if (socket.data.roomCode === roomCode) {
    socket.data.roomCode = null;
  }

  if (!state) return;

  state.participants.delete(socket.id);
  const participants = getParticipantsList(state);
  const stillPresent = hasUserInRoom(state, socket.user.id);

  socket.to(roomCode).emit('participant-left', {
    user: {
      id: socket.user.id,
      full_name: socket.user.full_name,
      role: socket.user.role,
    },
    participants,
  });

  if (!stillPresent && state.status !== 'ended') {
    const roleLabel = socket.user.role === 'mentor' ? 'Mentor' : 'Student';
    await emitSystemMessage(
      io,
      roomCode,
      state.sessionId,
      `${roleLabel} (${socket.user.full_name}) left the session`
    );
  }

  await persistRoomState(roomCode);

  if (state.participants.size === 0) {
    if (state.saveTimer) clearTimeout(state.saveTimer);
    roomStates.delete(roomCode);
  }
}

export async function markRoomStarted(io, roomCode, session) {
  const normalized = normalizeRoomCode(roomCode);
  const state = roomStates.get(normalized);
  if (state) {
    state.status = 'active';
  }
  io?.to(normalized).emit('session-started', { session });
}

export async function markRoomEnded(io, roomCode, session, reason = 'Mentor ended the session') {
  const normalized = normalizeRoomCode(roomCode);
  const state = roomStates.get(normalized);
  if (state) {
    await persistRoomState(normalized);
    state.status = 'ended';
  }

  if (session?.id) {
    await emitSystemMessage(io, normalized, session.id, reason);
  }

  io?.to(normalized).emit('session-ended', { session, reason });

  if (state) {
    if (state.saveTimer) clearTimeout(state.saveTimer);
    roomStates.delete(normalized);
  }
}

async function cleanupIdleSessions(io) {
  try {
    const cutoffIso = new Date(Date.now() - IDLE_TIMEOUT_MS).toISOString();
    const { data: staleSessions, error } = await supabaseAdmin
      .from('sessions')
      .select('id, room_code, status, updated_at')
      .in('status', ['waiting', 'active'])
      .lt('updated_at', cutoffIso);

    if (error || !staleSessions?.length) return;

    for (const stale of staleSessions) {
      const normalized = normalizeRoomCode(stale.room_code);
      const state = roomStates.get(normalized);
      // Do not close rooms that currently have connected participants
      if (state && state.participants.size > 0) continue;

      const nowIso = new Date().toISOString();
      const { data: updated } = await supabaseAdmin
        .from('sessions')
        .update({
          status: 'ended',
          ended_at: nowIso,
          updated_at: nowIso,
        })
        .eq('id', stale.id)
        .in('status', ['waiting', 'active'])
        .select('id, room_code, status, ended_at')
        .maybeSingle();

      if (updated) {
        await markRoomEnded(io, normalized, updated, 'Session ended automatically due to inactivity');
      }
    }
  } catch (err) {
    console.error('Idle session cleanup error:', err.message);
  }
}

export function registerSessionSockets(io) {
  const cleanupTimer = setInterval(() => {
    cleanupIdleSessions(io);
  }, IDLE_CHECK_INTERVAL_MS);
  cleanupTimer.unref?.();

  io.on('connection', (socket) => {
    socket.on('join-session', async ({ roomCode: rawRoomCode } = {}) => {
      try {
        const roomCode = normalizeRoomCode(rawRoomCode);
        if (!roomCode) {
          socket.emit('session-error', { message: 'Room code is required' });
          return;
        }

        const { data: session, error } = await supabaseAdmin
          .from('sessions')
          .select('id, room_code, mentor_id, student_id, status, language, code_content')
          .eq('room_code', roomCode)
          .maybeSingle();

        if (error || !session) {
          socket.emit('session-error', { message: 'Session not found' });
          return;
        }

        const isParticipant =
          session.mentor_id === socket.user.id || session.student_id === socket.user.id;

        if (!isParticipant) {
          socket.emit('session-error', { message: 'Unauthorized to join this session room' });
          return;
        }

        // Leave previous room if socket switches rooms
        if (socket.data.roomCode && socket.data.roomCode !== roomCode) {
          await handleLeaveRoom(io, socket, socket.data.roomCode);
        }

        let state = roomStates.get(roomCode);
        if (!state) {
          state = {
            sessionId: session.id,
            status: session.status,
            code: session.code_content ?? '',
            language: session.language || 'javascript',
            dirty: false,
            saveTimer: null,
            participants: new Map(),
          };
          roomStates.set(roomCode, state);
        } else {
          state.status = session.status;
        }

        const participantInfo = {
          id: socket.user.id,
          full_name: socket.user.full_name,
          role: socket.user.role,
        };

        const alreadyPresent = hasUserInRoom(state, socket.user.id);

        state.participants.set(socket.id, participantInfo);
        socket.data.roomCode = roomCode;
        socket.join(roomCode);

        const participants = getParticipantsList(state);

        socket.emit('sync-initial-state', {
          code: state.code,
          language: state.language,
          status: state.status,
          participants,
        });

        socket.to(roomCode).emit('participant-joined', {
          user: participantInfo,
          participants,
        });

        if (!alreadyPresent && state.status !== 'ended') {
          const roleLabel = socket.user.role === 'mentor' ? 'Mentor' : 'Student';
          await emitSystemMessage(
            io,
            roomCode,
            state.sessionId,
            `${roleLabel} (${socket.user.full_name}) joined the session`
          );
        }
      } catch (err) {
        socket.emit('session-error', { message: err.message || 'Failed to join session' });
      }
    });

    socket.on('code-change', ({ roomCode: rawRoomCode, code } = {}) => {
      const roomCode = normalizeRoomCode(rawRoomCode || socket.data.roomCode);
      const state = roomStates.get(roomCode);

      if (!state || socket.data.roomCode !== roomCode || typeof code !== 'string') {
        return;
      }

      if (state.status === 'ended') {
        return;
      }

      state.code = code;
      state.dirty = true;
      schedulePersist(roomCode);

      socket.to(roomCode).emit('code-change', {
        code,
        senderId: socket.user.id,
      });
    });

    socket.on('language-change', async ({ roomCode: rawRoomCode, language } = {}) => {
      const roomCode = normalizeRoomCode(rawRoomCode || socket.data.roomCode);
      const state = roomStates.get(roomCode);

      if (!state || socket.data.roomCode !== roomCode || typeof language !== 'string') {
        return;
      }

      if (state.status === 'ended') {
        return;
      }

      state.language = language;
      state.dirty = true;
      await persistRoomState(roomCode);

      socket.to(roomCode).emit('language-change', {
        language,
        senderId: socket.user.id,
      });
    });

    socket.on('send-message', async ({ roomCode: rawRoomCode, content } = {}) => {
      try {
        const roomCode = normalizeRoomCode(rawRoomCode || socket.data.roomCode);
        const state = roomStates.get(roomCode);

        if (!state || socket.data.roomCode !== roomCode) {
          socket.emit('session-error', { message: 'Join the session room before sending messages' });
          return;
        }

        if (state.status === 'ended') {
          socket.emit('session-error', { message: 'Cannot send messages in an ended session' });
          return;
        }

        const trimmed = typeof content === 'string' ? content.trim() : '';
        if (!trimmed) return;

        const { data: savedMessage, error } = await supabaseAdmin
          .from('messages')
          .insert({
            session_id: state.sessionId,
            sender_id: socket.user.id,
            sender_name: socket.user.full_name,
            sender_role: socket.user.role,
            content: trimmed.slice(0, 2000),
            message_type: 'user',
          })
          .select('id, session_id, sender_id, sender_name, sender_role, content, message_type, created_at')
          .single();

        if (error) {
          socket.emit('session-error', { message: 'Failed to send message' });
          return;
        }

        io.to(roomCode).emit('receive-message', { message: savedMessage });
      } catch (err) {
        socket.emit('session-error', { message: err.message || 'Failed to send message' });
      }
    });

    socket.on('leave-session', async ({ roomCode: rawRoomCode } = {}) => {
      const roomCode = normalizeRoomCode(rawRoomCode || socket.data.roomCode);
      await handleLeaveRoom(io, socket, roomCode);
    });

    // ── WebRTC 1-on-1 Signaling Events ──
    socket.on('webrtc-ready', ({ roomCode: rawRoomCode } = {}) => {
      const roomCode = normalizeRoomCode(rawRoomCode || socket.data.roomCode);
      if (!roomCode || socket.data.roomCode !== roomCode) return;

      socket.to(roomCode).emit('webrtc-ready', {
        userId: socket.user.id,
        role: socket.user.role,
        fullName: socket.user.full_name,
      });
    });

    socket.on('webrtc-offer', ({ roomCode: rawRoomCode, offer } = {}) => {
      const roomCode = normalizeRoomCode(rawRoomCode || socket.data.roomCode);
      if (!roomCode || socket.data.roomCode !== roomCode || !offer) return;

      socket.to(roomCode).emit('webrtc-offer', {
        offer,
        senderId: socket.user.id,
      });
    });

    socket.on('webrtc-answer', ({ roomCode: rawRoomCode, answer } = {}) => {
      const roomCode = normalizeRoomCode(rawRoomCode || socket.data.roomCode);
      if (!roomCode || socket.data.roomCode !== roomCode || !answer) return;

      socket.to(roomCode).emit('webrtc-answer', {
        answer,
        senderId: socket.user.id,
      });
    });

    socket.on('webrtc-ice-candidate', ({ roomCode: rawRoomCode, candidate } = {}) => {
      const roomCode = normalizeRoomCode(rawRoomCode || socket.data.roomCode);
      if (!roomCode || socket.data.roomCode !== roomCode || !candidate) return;

      socket.to(roomCode).emit('webrtc-ice-candidate', {
        candidate,
        senderId: socket.user.id,
      });
    });

    socket.on('media-state-change', ({ roomCode: rawRoomCode, audioEnabled, videoEnabled } = {}) => {
      const roomCode = normalizeRoomCode(rawRoomCode || socket.data.roomCode);
      if (!roomCode || socket.data.roomCode !== roomCode) return;

      socket.to(roomCode).emit('media-state-change', {
        userId: socket.user.id,
        audioEnabled: Boolean(audioEnabled),
        videoEnabled: Boolean(videoEnabled),
      });
    });

    socket.on('webrtc-leave', ({ roomCode: rawRoomCode } = {}) => {
      const roomCode = normalizeRoomCode(rawRoomCode || socket.data.roomCode);
      if (!roomCode || socket.data.roomCode !== roomCode) return;

      socket.to(roomCode).emit('webrtc-leave', {
        userId: socket.user.id,
      });
    });

    socket.on('disconnect', async () => {
      if (socket.data.roomCode) {
        await handleLeaveRoom(io, socket, socket.data.roomCode);
      }
    });
  });
}
