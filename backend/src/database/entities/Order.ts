import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToOne,
  OneToMany,
} from 'typeorm';
import { ExtractedSpec } from './ExtractedSpec';
import { PricingBreakdownEntity } from './PricingBreakdown';
import { ValidationResultEntity } from './ValidationResult';
import { WorkflowStateEntity } from './WorkflowState';
import { AuditLogEntity } from './AuditLog';

@Entity('orders')
export class Order {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    type: 'enum',
    enum: ['intake', 'extracted', 'priced', 'validated', 'in_workflow', 'approved', 'rejected'],
    default: 'intake',
  })
  status!: string;

  @Column({
    type: 'enum',
    enum: ['text', 'email', 'pdf', 'image'],
  })
  rawInputType!: string;

  @Column({ type: 'text', nullable: true })
  rawInputText?: string;

  @Column({ type: 'varchar', nullable: true })
  rawFileUrl?: string;

  @Column({ type: 'varchar', nullable: true })
  rawFileName?: string;

  @Column({ type: 'varchar', nullable: true })
  rawMimeType?: string;

  @Column({ type: 'varchar', nullable: true })
  customerName?: string;

  @Column({ type: 'varchar', nullable: true })
  customerEmail?: string;

  @Column({ type: 'varchar', nullable: true })
  customerPhone?: string;

  @Column({ type: 'text', nullable: true })
  workflowResumeUrl?: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  // Relationships
  @OneToOne(() => ExtractedSpec, spec => spec.order, { cascade: true })
  extractedSpec?: ExtractedSpec;

  @OneToOne(() => PricingBreakdownEntity, pricing => pricing.order, { cascade: true })
  pricingBreakdown?: PricingBreakdownEntity;

  @OneToOne(() => ValidationResultEntity, validation => validation.order, { cascade: true })
  validationResult?: ValidationResultEntity;

  @OneToOne(() => WorkflowStateEntity, workflow => workflow.order, { cascade: true })
  workflowState?: WorkflowStateEntity;

  @OneToMany(() => AuditLogEntity, log => log.order, { cascade: true })
  auditLogs?: AuditLogEntity[];
}

