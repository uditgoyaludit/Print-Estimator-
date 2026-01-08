import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const config = {
  // Database
  database: {
    url: process.env.DATABASE_URL || 'postgresql://print_user:print_password@localhost:5432/print_estimator',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    username: process.env.DB_USER || 'print_user',
    password: process.env.DB_PASSWORD || 'print_password',
    database: process.env.DB_NAME || 'print_estimator',
  },

  // OpenAI
  openai: {
    apiKey: process.env.OPENAI_API_KEY || '',
    baseURL: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
    model: process.env.OPENAI_MODEL || 'google/gemini-2.5-flash',
    maxRetries: 3,
  },

  // n8n
  n8n: {
    webhookUrl: process.env.N8N_WEBHOOK_URL || 'http://localhost:5678',
    user: process.env.N8N_USER || 'admin',
    password: process.env.N8N_PASSWORD || 'secure_password',
  },

  // Application
  app: {
    port: parseInt(process.env.API_PORT || '3000'),
    nodeEnv: process.env.NODE_ENV || 'development',
    logLevel: process.env.LOG_LEVEL || 'info',
  },

  // File Upload
  upload: {
    maxFileSize: parseInt(process.env.MAX_FILE_SIZE || '10485760'), // 10MB
    uploadDir: process.env.UPLOAD_DIR || './uploads',
    allowedMimeTypes: [
      'application/pdf',
      'image/jpeg',
      'image/jpg',
      'image/png',
      'text/plain',
    ],
  },
};

