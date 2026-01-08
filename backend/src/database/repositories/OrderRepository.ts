import { Repository } from 'typeorm';
import { AppDataSource } from '../data-source';
import { Order } from '../entities/Order';
import { AuditLogEntity } from '../entities/AuditLog';

export class OrderRepository {
  private repository: Repository<Order>;
  private auditRepository: Repository<AuditLogEntity>;

  constructor() {
    this.repository = AppDataSource.getRepository(Order);
    this.auditRepository = AppDataSource.getRepository(AuditLogEntity);
  }

  async create(orderData: Partial<Order>): Promise<Order> {
    const order = this.repository.create(orderData);
    return await this.repository.save(order);
  }

  async findById(id: string): Promise<Order | null> {
    return await this.repository.findOne({
      where: { id },
      relations: [
        'extractedSpec',
        'pricingBreakdown',
        'validationResult',
        'workflowState',
        'auditLogs',
      ],
    });
  }

  async update(id: string, updateData: Partial<Order>): Promise<Order> {
    const order = await this.findById(id);
    if (!order) {
      throw new Error('Order not found');
    }

    // Merge the update data into the existing order
    const updatedOrder = this.repository.merge(order, updateData);
    
    // Save the order with all relations
    const saved = await this.repository.save(updatedOrder);
    
    // Fetch fresh with all relations
    const result = await this.findById(id);
    if (!result) {
      throw new Error('Order not found after update');
    }
    return result;
  }

  async findAll(limit: number = 100, offset: number = 0): Promise<Order[]> {
    return await this.repository.find({
      take: limit,
      skip: offset,
      order: { createdAt: 'DESC' },
      relations: ['extractedSpec', 'pricingBreakdown', 'validationResult'],
    });
  }

  async addAuditLog(
    orderId: string,
    eventType: string,
    actor: string,
    payload: Record<string, any>
  ): Promise<void> {
    const log = this.auditRepository.create({
      orderId,
      eventType,
      actor,
      payload,
    });
    await this.auditRepository.save(log);
  }

  async getAuditLogs(orderId: string): Promise<AuditLogEntity[]> {
    return await this.auditRepository.find({
      where: { orderId },
      order: { timestamp: 'DESC' },
    });
  }
}

