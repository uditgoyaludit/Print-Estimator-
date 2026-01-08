import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  UpdateDateColumn,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { Order } from './Order';

@Entity('workflow_states')
export class WorkflowStateEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('uuid')
  orderId!: string;

  @Column({ type: 'varchar' })
  workflowType!: string;

  @Column({ type: 'varchar', nullable: true })
  n8nExecutionId?: string;

  @Column({ type: 'varchar' })
  currentStep!: string;

  @Column({ type: 'jsonb' })
  stateData!: Record<string, any>;

  @UpdateDateColumn()
  updatedAt!: Date;

  // Relationship
  @OneToOne(() => Order, order => order.workflowState)
  @JoinColumn({ name: 'orderId' })
  order!: Order;
}

