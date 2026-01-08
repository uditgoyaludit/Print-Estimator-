import 'reflect-metadata';
import express, { Application } from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { config } from './config';
import { logger } from './utils/logger';
import { AppDataSource } from './database/data-source';
import { errorHandler } from './api/middleware/error.middleware';
import ordersRoutes from './api/routes/orders.routes';
import healthRoutes from './api/routes/health.routes';

class Server {
  private app: Application;
  private port: number;

  constructor() {
    this.app = express();
    this.port = config.app.port;
    this.initializeMiddlewares();
    this.initializeRoutes();
    this.initializeErrorHandling();
  }

  private initializeMiddlewares(): void {
    // CORS
    this.app.use(cors({
      origin: '*', // Configure appropriately for production
      credentials: true,
    }));

    // Body parsing
    this.app.use(express.json());
    this.app.use(express.urlencoded({ extended: true }));

    // Rate limiting
    const limiter = rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 100, // Limit each IP to 100 requests per windowMs
      message: 'Too many requests from this IP, please try again later.',
    });
    this.app.use('/api/', limiter);

    // Request logging
    this.app.use((req, res, next) => {
      logger.info('Incoming request', {
        method: req.method,
        path: req.path,
        ip: req.ip,
      });
      next();
    });
  }

  private initializeRoutes(): void {
    // API routes
    this.app.use('/api/v1/health', healthRoutes);
    this.app.use('/api/v1/orders', ordersRoutes);

    // Root endpoint
    this.app.get('/', (req, res) => {
      res.json({
        name: 'AI Print Estimator API',
        version: '1.0.0',
        status: 'running',
        documentation: '/api-docs',
      });
    });

    // API documentation placeholder
    this.app.get('/api-docs', (req, res) => {
      res.json({
        message: 'API Documentation',
        endpoints: {
          health: 'GET /api/v1/health',
          orders: {
            intake: 'POST /api/v1/orders/intake',
            estimate: 'POST /api/v1/orders/estimate',
            getOrder: 'GET /api/v1/orders/:id',
            getStatus: 'GET /api/v1/orders/:id/status',
            listOrders: 'GET /api/v1/orders',
            approve: 'POST /api/v1/orders/:id/approve',
            reject: 'POST /api/v1/orders/:id/reject',
            extract: 'POST /api/v1/orders/:id/extract',
            price: 'POST /api/v1/orders/:id/price',
            validate: 'POST /api/v1/orders/:id/validate',
          },
        },
      });
    });
  }

  private initializeErrorHandling(): void {
    this.app.use(errorHandler);
  }

  public async start(): Promise<void> {
    try {
      // Initialize database
      logger.info('Initializing database connection...');
      await AppDataSource.initialize();
      logger.info('Database connected successfully');

      // Start server
      this.app.listen(this.port, () => {
        logger.info(`Server running on port ${this.port}`);
        logger.info(`Environment: ${config.app.nodeEnv}`);
        logger.info(`API URL: http://localhost:${this.port}`);
        logger.info(`Health check: http://localhost:${this.port}/api/v1/health`);
      });
    } catch (error) {
      logger.error('Failed to start server', { error });
      process.exit(1);
    }
  }
}

// Start server
const server = new Server();
server.start();

export default server;

