import crypto from 'crypto';
import { Router } from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { requireRole, verifySupabaseJwt } from '../middleware/authMiddleware.js';
import { markRoomEnded, markRoomStarted } from '../sockets/sessionSocket.js';

const router = Router();

const SESSION_SELECT = `
  id,
  room_code,
  title,
  mentor_id,
  student_id,
  status,
  language,
  code_content,
  started_at,
  ended_at,
  created_at,
  updated_at,
  mentor:profiles!sessions_mentor_id_fkey(id, full_name, email, role, avatar_url),
  student:profiles!sessions_student_id_fkey(id, full_name, email, role, avatar_url)
`;

function normalizeRoomCode(code = '') {
  return code.trim().toUpperCase();
}

function generateRoomCode() {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

router.use(verifySupabaseJwt);

/**
 * POST /api/sessions
 * Create a new mentorship session (Mentor only).
 */
router.post('/', requireRole('mentor'), async (req, res) => {
  try {
    const title = req.body?.title?.trim();
    const language = req.body?.language?.trim() || 'javascript';

    if (!title) {
      return res.status(400).json({ message: 'Session title is required' });
    }

    let roomCode = generateRoomCode();
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data: existing } = await supabaseAdmin
        .from('sessions')
        .select('id')
        .eq('room_code', roomCode)
        .maybeSingle();
      if (!existing) break;
      roomCode = generateRoomCode();
    }

    const { data: session, error } = await supabaseAdmin
      .from('sessions')
      .insert({
        room_code: roomCode,
        title,
        mentor_id: req.user.id,
        language,
        status: 'waiting',
      })
      .select(SESSION_SELECT)
      .single();

    if (error) {
      return res.status(500).json({ message: 'Failed to create session', error: error.message });
    }

    return res.status(201).json({ session });
  } catch (err) {
    return res.status(500).json({ message: 'Server error', error: err.message });
  }
});

/**
 * GET /api/sessions
 * List sessions for the authenticated user (optionally filtered by ?status=waiting|active|ended).
 */
router.get('/', async (req, res) => {
  try {
    const { status } = req.query;
    const validStatuses = ['waiting', 'active', 'ended'];

    let query = supabaseAdmin
      .from('sessions')
      .select(SESSION_SELECT)
      .or(`mentor_id.eq.${req.user.id},student_id.eq.${req.user.id}`)
      .order('created_at', { ascending: false });

    if (status && validStatuses.includes(status)) {
      query = query.eq('status', status);
    }

    const { data: sessions, error } = await query;

    if (error) {
      return res.status(500).json({ message: 'Failed to fetch sessions', error: error.message });
    }

    return res.json({ sessions: sessions || [] });
  } catch (err) {
    return res.status(500).json({ message: 'Server error', error: err.message });
  }
});

/**
 * GET /api/sessions/:roomCode
 * Fetch session details & validate participant access.
 */
router.get('/:roomCode', async (req, res) => {
  try {
    const roomCode = normalizeRoomCode(req.params.roomCode);

    const { data: session, error } = await supabaseAdmin
      .from('sessions')
      .select(SESSION_SELECT)
      .eq('room_code', roomCode)
      .maybeSingle();

    if (error) {
      return res.status(500).json({ message: 'Failed to fetch session', error: error.message });
    }

    if (!session) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Session not found' });
    }

    const isMentor = session.mentor_id === req.user.id;
    const isAssignedStudent = session.student_id === req.user.id;

    if (isMentor || isAssignedStudent) {
      return res.json({ session });
    }

    if (session.student_id && session.student_id !== req.user.id) {
      return res.status(403).json({
        code: 'ROOM_FULL',
        message: 'This 1-on-1 session already has a student assigned.',
      });
    }

    if (req.user.role !== 'student') {
      return res.status(403).json({
        code: 'FORBIDDEN',
        message: 'Only the session mentor or an invited student can access this room.',
      });
    }

    if (session.status === 'ended') {
      return res.status(403).json({
        code: 'SESSION_ENDED',
        message: 'This session has already ended.',
      });
    }

    return res.json({ session, canJoin: true });
  } catch (err) {
    return res.status(500).json({ message: 'Server error', error: err.message });
  }
});

/**
 * POST /api/sessions/:roomCode/join
 * Student joins session via room code / invite link (enforces 1-on-1 limit).
 */
router.post('/:roomCode/join', async (req, res) => {
  try {
    const roomCode = normalizeRoomCode(req.params.roomCode);

    const { data: session, error } = await supabaseAdmin
      .from('sessions')
      .select(SESSION_SELECT)
      .eq('room_code', roomCode)
      .maybeSingle();

    if (error) {
      return res.status(500).json({ message: 'Failed to load session', error: error.message });
    }

    if (!session) {
      return res.status(404).json({ code: 'NOT_FOUND', message: 'Session not found' });
    }

    if (session.mentor_id === req.user.id) {
      return res.json({ session });
    }

    if (req.user.role !== 'student') {
      return res.status(403).json({
        code: 'FORBIDDEN',
        message: 'Only students can join another mentor’s session.',
      });
    }

    if (session.status === 'ended') {
      return res.status(400).json({
        code: 'SESSION_ENDED',
        message: 'This session has already ended.',
      });
    }

    if (session.student_id && session.student_id !== req.user.id) {
      return res.status(409).json({
        code: 'ROOM_FULL',
        message: 'This 1-on-1 session is already full.',
      });
    }

    const updates = {
      student_id: req.user.id,
      updated_at: new Date().toISOString(),
    };

    if (session.status === 'waiting') {
      updates.status = 'active';
      updates.started_at = session.started_at || new Date().toISOString();
    }

    const { data: updatedSession, error: updateError } = await supabaseAdmin
      .from('sessions')
      .update(updates)
      .eq('id', session.id)
      .select(SESSION_SELECT)
      .single();

    if (updateError) {
      return res.status(500).json({ message: 'Failed to join session', error: updateError.message });
    }

    if (session.status === 'waiting') {
      await markRoomStarted(req.app.get('io'), roomCode, updatedSession);
    }

    return res.json({ session: updatedSession });
  } catch (err) {
    return res.status(500).json({ message: 'Server error', error: err.message });
  }
});

/**
 * PATCH /api/sessions/:roomCode/start
 * Start an active session (Mentor only).
 */
router.patch('/:roomCode/start', requireRole('mentor'), async (req, res) => {
  try {
    const roomCode = normalizeRoomCode(req.params.roomCode);

    const { data: session, error } = await supabaseAdmin
      .from('sessions')
      .select('id, mentor_id, status, started_at')
      .eq('room_code', roomCode)
      .maybeSingle();

    if (error) {
      return res.status(500).json({ message: 'Failed to load session', error: error.message });
    }

    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }

    if (session.mentor_id !== req.user.id) {
      return res.status(403).json({ message: 'Only the session mentor can start this session' });
    }

    if (session.status === 'ended') {
      return res.status(400).json({ message: 'Cannot start an ended session' });
    }

    const { data: updatedSession, error: updateError } = await supabaseAdmin
      .from('sessions')
      .update({
        status: 'active',
        started_at: session.started_at || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', session.id)
      .select(SESSION_SELECT)
      .single();

    if (updateError) {
      return res.status(500).json({ message: 'Failed to start session', error: updateError.message });
    }

    await markRoomStarted(req.app.get('io'), roomCode, updatedSession);

    return res.json({ session: updatedSession });
  } catch (err) {
    return res.status(500).json({ message: 'Server error', error: err.message });
  }
});

/**
 * PATCH /api/sessions/:roomCode/end
 * End an active/waiting session (Mentor only).
 */
router.patch('/:roomCode/end', requireRole('mentor'), async (req, res) => {
  try {
    const roomCode = normalizeRoomCode(req.params.roomCode);

    const { data: session, error } = await supabaseAdmin
      .from('sessions')
      .select('id, mentor_id, status')
      .eq('room_code', roomCode)
      .maybeSingle();

    if (error) {
      return res.status(500).json({ message: 'Failed to load session', error: error.message });
    }

    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }

    if (session.mentor_id !== req.user.id) {
      return res.status(403).json({ message: 'Only the session mentor can end this session' });
    }

    const { data: updatedSession, error: updateError } = await supabaseAdmin
      .from('sessions')
      .update({
        status: 'ended',
        ended_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', session.id)
      .select(SESSION_SELECT)
      .single();

    if (updateError) {
      return res.status(500).json({ message: 'Failed to end session', error: updateError.message });
    }

    await markRoomEnded(req.app.get('io'), roomCode, updatedSession);

    return res.json({ session: updatedSession });
  } catch (err) {
    return res.status(500).json({ message: 'Server error', error: err.message });
  }
});

/**
 * GET /api/sessions/:roomCode/messages
 * Fetch chat & system message history for a session (participants only).
 */
router.get('/:roomCode/messages', async (req, res) => {
  try {
    const roomCode = normalizeRoomCode(req.params.roomCode);

    const { data: session, error: sessionError } = await supabaseAdmin
      .from('sessions')
      .select('id, mentor_id, student_id')
      .eq('room_code', roomCode)
      .maybeSingle();

    if (sessionError) {
      return res.status(500).json({ message: 'Failed to load session', error: sessionError.message });
    }

    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }

    const isParticipant =
      session.mentor_id === req.user.id || session.student_id === req.user.id;

    if (!isParticipant) {
      return res.status(403).json({ message: 'Unauthorized to view session messages' });
    }

    const { data: messages, error: messagesError } = await supabaseAdmin
      .from('messages')
      .select('id, session_id, sender_id, sender_name, sender_role, content, message_type, created_at')
      .eq('session_id', session.id)
      .order('created_at', { ascending: true });

    if (messagesError) {
      return res.status(500).json({ message: 'Failed to load messages', error: messagesError.message });
    }

    return res.json({ messages: messages || [] });
  } catch (err) {
    return res.status(500).json({ message: 'Server error', error: err.message });
  }
});

export default router;
