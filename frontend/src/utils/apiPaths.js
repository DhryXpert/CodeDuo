export const API_PATHS = {
  AUTH: {
    ME: '/api/auth/me',
  },
  SESSIONS: {
    LIST: '/api/sessions',
    CREATE: '/api/sessions',
    BY_CODE: (roomCode) => `/api/sessions/${roomCode}`,
    JOIN: (roomCode) => `/api/sessions/${roomCode}/join`,
    START: (roomCode) => `/api/sessions/${roomCode}/start`,
    END: (roomCode) => `/api/sessions/${roomCode}/end`,
    MESSAGES: (roomCode) => `/api/sessions/${roomCode}/messages`,
  },
};
