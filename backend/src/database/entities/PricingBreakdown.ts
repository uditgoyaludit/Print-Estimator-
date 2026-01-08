import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { Order } from './Order';

@Entity('pricing_breakdowns')
export class PricingBreakdownEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('uuid')
  orderId!: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  materialCost!: number;

  @Column({
    type: 'enum',
    enum: ['digital', 'offset'],
  })
  printMethod!: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  setupCost!: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  finishingCost!: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  margin!: number;

  @Column({ type: 'decimal', precision: 5, scale: 2 })
  rushMultiplier!: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  totalPrice!: number;

  @Column({ type: 'jsonb' })
  breakdown!: {
    basePrice: number;
    priceWithMargin: number;
    finalPrice: number;
  };

  @CreateDateColumn()
  calculatedAt!: Date;

  // Relationship
  @OneToOne(() => Order, order => order.pricingBreakdown)
  @JoinColumn({ name: 'orderId' })
  order!: Order;
}

