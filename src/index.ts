import express, { Express } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/auth';
import notesRoutes from './routes/notes';
import healthRoutes from './routes/health';
import usersRoutes from './routes/users';
import { requestLogger } from './middleware/logging';
import { setupSwagger } from './config/swagger';
import { db } from './database/db';

dotenv.config();

const app: Express = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(requestLogger);

// Routes
app.use('/auth', authRoutes);
app.use('/notes', notesRoutes);
app.use('/health', healthRoutes);
app.use('/users', usersRoutes);

// Swagger documentation
setupSwagger(app);

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'Quick Notes API',
    documentation: '/api-docs',
    health: '/health'
  });
});

// Start server after database initialization
async function startServer() {
  try {
    await db.ensureInitialized();
    app.listen(PORT, () => {
      console.log(`🚀 Server is running on http://localhost:${PORT}`);
      console.log(`📚 API Documentation: http://localhost:${PORT}/api-docs`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();

