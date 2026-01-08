import { Router, Request, Response } from 'express';
import { AppDataSource } from '../../database/data-source';

const router = Router();

/**
 * GET /api/v1/health
 * 
 * Health check endpoint
 */
router.get('/', async (req: Request, res: Response) => {
  const health = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    database: 'disconnected',
  };

  try {
    if (AppDataSource.isInitialized) {
      await AppDataSource.query('SELECT 1');
      health.database = 'connected';
    }
  } catch (error) {
    health.database = 'error';
  }

  const statusCode = health.database === 'connected' ? 200 : 503;

  res.status(statusCode).json(health);
});

export default router;

