import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createServer } from 'http';
import { Server } from 'socket.io';
import authRoutes from './routes/authRoutes.js';
import sessionRoutes from './routes/sessionRoutes.js';
import { verifySocketJwt } from './middleware/socketAuthMiddleware.js';
import { registerSessionSockets } from './sockets/sessionSocket.js';

dotenv.config();

const app = express();
const httpServer = createServer(app);

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim().replace(/\/$/, ''))
  .filter(Boolean);

const isDev = process.env.NODE_ENV !== 'production';
const localhostOriginRegex = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;

function corsOrigin(origin, callback) {
  if (!origin) {
    return callback(null, true);
  }
  const normalized = origin.replace(/\/$/, '');
  if (allowedOrigins.includes(normalized) || (isDev && localhostOriginRegex.test(normalized))) {
    return callback(null, true);
  }
  return callback(null, false);
}

app.use(
  cors({
    origin: corsOrigin,
    credentials: true,
  })
);
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'codeduo-backend',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/sessions', sessionRoutes);

const io = new Server(httpServer, {
  cors: {
    origin: corsOrigin,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

io.use(verifySocketJwt);
registerSessionSockets(io);
app.set('io', io);

const PORT = process.env.PORT || 5000;
httpServer.listen(PORT, () => {
  console.log(`CodeDuo backend running on http://localhost:${PORT}`);
});
