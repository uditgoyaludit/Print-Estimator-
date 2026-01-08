import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { config } from '../config';
import { Order } from './entities/Order';
import { ExtractedSpec } from './entities/ExtractedSpec';
import { PricingBreakdownEntity } from './entities/PricingBreakdown';
import { ValidationResultEntity } from './entities/ValidationResult';
import { WorkflowStateEntity } from './entities/WorkflowState';
import { AuditLogEntity } from './entities/AuditLog';

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: config.database.host,
  port: config.database.port,
  username: config.database.username,
  password: config.database.password,
  database: config.database.database,
  synchronize: false, // Tables created by Docker init script
  logging: config.app.nodeEnv === 'development',
  entities: [
    Order,
    ExtractedSpec,
    PricingBreakdownEntity,
    ValidationResultEntity,
    WorkflowStateEntity,
    AuditLogEntity,
  ],
  migrations: ['src/database/migrations/**/*.ts'],
  subscribers: [],
});

