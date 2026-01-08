import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { Order } from './Order';

@Entity('validation_results')
export class ValidationResultEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('uuid')
  orderId!: string;

  @Column({
    type: 'enum',
    enum: ['auto_approve', 'needs_review', 'rejected'],
  })
  status!: string;

  @Column({ type: 'jsonb' })
  issues!: Array<{
    type: string;
    field?: string;
    message: string;
    severity: 'low' | 'medium' | 'high';
    suggestedAction?: string;
  }>;

  @CreateDateColumn()
  validatedAt!: Date;

  // Relationship
  @OneToOne(() => Order, order => order.validationResult)
  @JoinColumn({ name: 'orderId' })
  order!: Order;
}

