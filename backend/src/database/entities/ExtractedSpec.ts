import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { Order } from './Order';

@Entity('extracted_specs')
export class ExtractedSpec {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('uuid')
  orderId!: string;

  @Column({ type: 'varchar' })
  productType!: string;

  @Column({ type: 'integer', nullable: true })
  quantity?: number;

  @Column({ type: 'varchar' })
  size!: string;

  @Column({ type: 'varchar' })
  paperType!: string;

  @Column({
    type: 'enum',
    enum: ['full_color', 'black_white', 'spot_color'],
  })
  colorMode!: string;

  @Column({ type: 'jsonb' })
  finishing!: string[];

  @Column({ type: 'date', nullable: true })
  deliveryDate?: Date;

  @Column({ type: 'integer', nullable: true })
  artworkResolutionDpi?: number;

  @Column({ type: 'jsonb' })
  confidenceScores!: {
    quantity: number;
    paper_type: number;
    size: number;
    color_mode: number;
    finishing: number;
    delivery_date: number;
    product_type: number;
  };

  @Column({ type: 'jsonb' })
  llmRawResponse!: any;

  @CreateDateColumn()
  extractionTimestamp!: Date;

  // Relationship
  @OneToOne(() => Order, order => order.extractedSpec)
  @JoinColumn({ name: 'orderId' })
  order!: Order;
}

