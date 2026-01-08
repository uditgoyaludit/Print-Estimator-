import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Order } from './Order';

@Entity('audit_logs')
export class AuditLogEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('uuid')
  orderId!: string;

  @Column({ type: 'varchar' })
  eventType!: string;

  @Column({ type: 'varchar' })
  actor!: string;

  @Column({ type: 'jsonb' })
  payload!: Record<string, any>;

  @CreateDateColumn()
  timestamp!: Date;

  // Relationship
  @ManyToOne(() => Order, order => order.auditLogs)
  @JoinColumn({ name: 'orderId' })
  order!: Order;
}

