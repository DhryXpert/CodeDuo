import { io } from 'socket.io-client';
import { supabase } from './supabase';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

export async function createAuthenticatedSocket() {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  return io(SOCKET_URL, {
    auth: {
      token: session?.access_token || '',
    },
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1000,
  });
}
