import { io } from 'socket.io-client';
import { supabase } from './supabase';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

export async function createAuthenticatedSocket() {
  return io(SOCKET_URL, {
    auth: async (cb) => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      cb({ token: session?.access_token || '' });
    },
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
  });
}
