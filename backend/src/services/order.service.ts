import { OrderRepository } from '../database/repositories/OrderRepository';
import { IntakeService, OrderInput } from '../intake/intake.service';
import { AIExtractionService } from '../ai/extraction.service';
import { PricingEngine } from '../pricing/pricing.engine';
import { ValidationEngine } from '../validation/validation.engine';
import { N8nWorkflowClient } from '../workflows/n8n.client';
import { logger } from '../utils/logger';
import { NotFoundError, ValidationError as AppValidationError } from '../utils/errors';
import { Order } from '../database/entities/Order';
import { ExtractedSpec } from '../database/entities/ExtractedSpec';
import { PricingBreakdownEntity } from '../database/entities/PricingBreakdown';
import { ValidationResultEntity } from '../database/entities/ValidationResult';
import { WorkflowStateEntity } from '../database/entities/WorkflowState';
import { ExtractedSpecs } from '../schema/order.schema';

/**
 * Order Service
 * 
 * Orchestrates the entire order processing pipeline:
 * 1. Intake
 * 2. AI Extraction
 * 3. Pricing
 * 4. Validation
 * 5. Workflow Orchestration
 */
export class OrderService {
  private orderRepo: OrderRepository;
  private intakeService: IntakeService;
  private aiService: AIExtractionService;
  private pricingEngine: PricingEngine;
  private validationEngine: ValidationEngine;
  private n8nClient: N8nWorkflowClient;

  constructor() {
    this.orderRepo = new OrderRepository();
    this.intakeService = new IntakeService();
    this.aiService = new AIExtractionService();
    this.pricingEngine = new PricingEngine();
    this.validationEngine = new ValidationEngine();
    this.n8nClient = new N8nWorkflowClient();
  }

  /**
   * Process order intake
   */
  async processIntake(input: OrderInput): Promise<Order> {
    logger.info('Processing order intake', { type: input.type });

    // Step 1: Intake processing
    const rawOrder = await this.intakeService.processOrder(input);

    // Create order in database
    const order = await this.orderRepo.create({
      status: 'intake',
      rawInputType: rawOrder.type,
      rawInputText: rawOrder.text,
      rawFileUrl: rawOrder.fileUrl,
      rawFileName: rawOrder.fileName,
      rawMimeType: rawOrder.mimeType,
      customerName: rawOrder.customerName,
      customerEmail: rawOrder.customerEmail,
      customerPhone: rawOrder.customerPhone,
    });

    await this.orderRepo.addAuditLog(order.id, 'order_created', 'system', {
      inputType: rawOrder.type,
    });

    logger.info('Order created', { orderId: order.id });

    return order;
  }

  /**
   * Extract specifications using AI
   */
  async extractSpecifications(orderId: string): Promise<Order> {
    const order = await this.getOrderById(orderId);

    if (order.status !== 'intake') {
      throw new AppValidationError('Order must be in intake status for extraction');
    }

    logger.info('Extracting specifications', { orderId });

    // Prepare extraction input
    const extractionInput: any = {
      type: order.rawInputType,
    };

    if (order.rawInputType === 'image' && order.rawFileUrl) {
      const imageData = await this.intakeService.processImageForVision(order.rawFileUrl);
      extractionInput.imageData = imageData;
    } else {
      extractionInput.text = order.rawInputText || '';
    }

    // Call AI extraction
    const extractionResult = await this.aiService.extractSpecifications(extractionInput);

    // Save extracted specs to database
    const extractedSpec = new ExtractedSpec();
    extractedSpec.orderId = order.id;
    extractedSpec.productType = extractionResult.specs.product_type;
    extractedSpec.quantity = extractionResult.specs.quantity || undefined;
    extractedSpec.size = extractionResult.specs.size;
    extractedSpec.paperType = extractionResult.specs.paper_type;
    extractedSpec.colorMode = extractionResult.specs.color_mode;
    extractedSpec.finishing = extractionResult.specs.finishing;
    extractedSpec.deliveryDate = extractionResult.specs.delivery_date
      ? new Date(extractionResult.specs.delivery_date)
      : undefined;
    extractedSpec.artworkResolutionDpi = extractionResult.specs.artwork_resolution_dpi || undefined;
    extractedSpec.confidenceScores = extractionResult.specs.confidence;
    extractedSpec.llmRawResponse = extractionResult.rawResponse;

    order.extractedSpec = extractedSpec;
    order.status = 'extracted';

    await this.orderRepo.update(order.id, order);
    await this.orderRepo.addAuditLog(order.id, 'specs_extracted', 'ai_service', {
      attempts: extractionResult.attempts,
    });

    logger.info('Specifications extracted', { orderId });

    return await this.getOrderById(orderId);
  }

  /**
   * Calculate pricing
   */
  async calculatePricing(orderId: string): Promise<Order> {
    const order = await this.getOrderById(orderId);

    if (!order.extractedSpec) {
      throw new AppValidationError('Order must have extracted specs for pricing');
    }

    logger.info('Calculating pricing', { orderId });

    const specs: ExtractedSpecs = {
      product_type: order.extractedSpec.productType,
      quantity: order.extractedSpec.quantity || null,
      size: order.extractedSpec.size,
      paper_type: order.extractedSpec.paperType,
      color_mode: order.extractedSpec.colorMode as any,
      finishing: order.extractedSpec.finishing,
      delivery_date: order.extractedSpec.deliveryDate 
        ? (order.extractedSpec.deliveryDate instanceof Date 
          ? order.extractedSpec.deliveryDate.toISOString() 
          : order.extractedSpec.deliveryDate) 
        : null,
      artwork_resolution_dpi: order.extractedSpec.artworkResolutionDpi || null,
      confidence: order.extractedSpec.confidenceScores,
    };

    const pricingBreakdown = this.pricingEngine.calculatePrice(specs);

    // Save pricing to database
    const pricingEntity = new PricingBreakdownEntity();
    pricingEntity.orderId = order.id;
    pricingEntity.materialCost = pricingBreakdown.materialCost;
    pricingEntity.printMethod = pricingBreakdown.printMethod;
    pricingEntity.setupCost = pricingBreakdown.setupCost;
    pricingEntity.finishingCost = pricingBreakdown.finishingCost;
    pricingEntity.margin = pricingBreakdown.margin;
    pricingEntity.rushMultiplier = pricingBreakdown.rushMultiplier;
    pricingEntity.totalPrice = pricingBreakdown.totalPrice;
    pricingEntity.breakdown = pricingBreakdown.breakdown;

    order.pricingBreakdown = pricingEntity;
    order.status = 'priced';

    await this.orderRepo.update(order.id, order);
    await this.orderRepo.addAuditLog(order.id, 'pricing_calculated', 'pricing_engine', {
      totalPrice: pricingBreakdown.totalPrice,
    });

    logger.info('Pricing calculated', { orderId, totalPrice: pricingBreakdown.totalPrice });

    return await this.getOrderById(orderId);
  }

  /**
   * Validate order
   */
  async validateOrder(orderId: string): Promise<Order> {
    const order = await this.getOrderById(orderId);

    if (!order.extractedSpec) {
      throw new AppValidationError('Order must have extracted specs for validation');
    }

    logger.info('Validating order', { orderId });

    const specs: ExtractedSpecs = {
      product_type: order.extractedSpec.productType,
      quantity: order.extractedSpec.quantity || null,
      size: order.extractedSpec.size,
      paper_type: order.extractedSpec.paperType,
      color_mode: order.extractedSpec.colorMode as any,
      finishing: order.extractedSpec.finishing,
      delivery_date: order.extractedSpec.deliveryDate 
        ? (order.extractedSpec.deliveryDate instanceof Date 
          ? order.extractedSpec.deliveryDate.toISOString() 
          : order.extractedSpec.deliveryDate) 
        : null,
      artwork_resolution_dpi: order.extractedSpec.artworkResolutionDpi || null,
      confidence: order.extractedSpec.confidenceScores,
    };

    const validationResult = this.validationEngine.validate(specs);

    // Save validation result
    const validationEntity = new ValidationResultEntity();
    validationEntity.orderId = order.id;
    validationEntity.status = validationResult.status;
    validationEntity.issues = validationResult.issues;

    order.validationResult = validationEntity;
    order.status = 'validated';

    await this.orderRepo.update(order.id, order);
    await this.orderRepo.addAuditLog(order.id, 'order_validated', 'validation_engine', {
      status: validationResult.status,
      issueCount: validationResult.issues.length,
    });

    logger.info('Order validated', { orderId, status: validationResult.status });

    return await this.getOrderById(orderId);
  }

  /**
   * Trigger workflow based on validation status
   */
  async triggerWorkflow(orderId: string): Promise<Order> {
    const order = await this.getOrderById(orderId);

    if (!order.validationResult) {
      throw new AppValidationError('Order must be validated before triggering workflow');
    }

    logger.info('Triggering workflow', { orderId, status: order.validationResult.status });

    const orderData = this.prepareWorkflowData(order);

    let executionId: string;
    let resumeUrl: string | undefined;
    let workflowType: string;

    // Check for high-value escalation
    if (order.pricingBreakdown && order.pricingBreakdown.totalPrice > 5000) {
      workflowType = 'high-value-escalation';
      const result = await this.n8nClient.triggerHighValueEscalation(order.id, orderData);
      executionId = result.executionId;
      resumeUrl = result.resumeUrl;
    } else {
      // Route based on validation status
      switch (order.validationResult.status) {
        case 'auto_approve':
          workflowType = 'auto-approve';
          const autoApproveResult = await this.n8nClient.triggerAutoApprove(order.id, orderData);
          executionId = autoApproveResult.executionId;
          resumeUrl = autoApproveResult.resumeUrl;
          break;
        case 'needs_review':
          workflowType = 'needs-review';
          const needsReviewResult = await this.n8nClient.triggerNeedsReview(order.id, orderData);
          executionId = needsReviewResult.executionId;
          resumeUrl = needsReviewResult.resumeUrl;
          break;
        case 'rejected':
          workflowType = 'rejected';
          const rejectedResult = await this.n8nClient.triggerRejected(order.id, orderData);
          executionId = rejectedResult.executionId;
          resumeUrl = rejectedResult.resumeUrl;
          break;
        default:
          throw new AppValidationError(`Unknown validation status: ${order.validationResult.status}`);
      }
    }

    // Save workflow state
    const workflowState = new WorkflowStateEntity();
    workflowState.orderId = order.id;
    workflowState.workflowType = workflowType;
    workflowState.n8nExecutionId = executionId;
    workflowState.currentStep = 'triggered';
    workflowState.stateData = {};

    order.workflowState = workflowState;
    order.status = 'in_workflow';
    order.workflowResumeUrl = resumeUrl; // Store the resume URL

    await this.orderRepo.update(order.id, order);
    await this.orderRepo.addAuditLog(order.id, 'workflow_triggered', 'n8n_client', {
      workflowType,
      executionId,
      resumeUrl,
    });

    logger.info('Workflow triggered', { orderId, workflowType, executionId });

    return await this.getOrderById(orderId);
  }

  /**
   * Process complete estimate (intake -> extract -> price -> validate -> workflow)
   */
  async processCompleteEstimate(input: OrderInput): Promise<Order> {
    let order = await this.processIntake(input);
    order = await this.extractSpecifications(order.id);
    order = await this.calculatePricing(order.id);
    order = await this.validateOrder(order.id);
    order = await this.triggerWorkflow(order.id);
    return order;
  }

  /**
   * Approve order
   */
  async approveOrder(orderId: string, approver: string, notes?: string): Promise<Order> {
    const order = await this.getOrderById(orderId);

    order.status = 'approved';
    await this.orderRepo.update(order.id, order);
    await this.orderRepo.addAuditLog(order.id, 'order_approved', approver, { notes });

    logger.info('Order approved', { orderId, approver });

    // Resume n8n workflow if it's waiting (for any approver - customer or CSR)
    if (order.workflowResumeUrl) {
      this.n8nClient.resumeCustomerResponse(order.workflowResumeUrl, order.id, 'approved').catch(err => 
        logger.warn('Failed to trigger n8n resume', { error: err.message })
      );
    }

    return await this.getOrderById(orderId);
  }

  /**
   * Reject order
   */
  async rejectOrder(orderId: string, reason: string, rejectedBy: string): Promise<Order> {
    const order = await this.getOrderById(orderId);

    order.status = 'rejected';
    await this.orderRepo.update(order.id, order);
    await this.orderRepo.addAuditLog(order.id, 'order_rejected', rejectedBy, { reason });

    logger.info('Order rejected', { orderId, rejectedBy, reason });

    // Resume n8n workflow if it's waiting (for any rejector - customer or CSR)
    if (order.workflowResumeUrl) {
      this.n8nClient.resumeCustomerResponse(order.workflowResumeUrl, order.id, 'rejected').catch(err => 
        logger.warn('Failed to trigger n8n resume', { error: err.message })
      );
    }

    return await this.getOrderById(orderId);
  }

  /**
   * Get order by ID
   */
  async getOrderById(orderId: string): Promise<Order> {
    const order = await this.orderRepo.findById(orderId);
    if (!order) {
      throw new NotFoundError(`Order ${orderId} not found`);
    }
    return order;
  }

  /**
   * Get all orders
   */
  async getAllOrders(limit: number = 100, offset: number = 0): Promise<Order[]> {
    return await this.orderRepo.findAll(limit, offset);
  }

  /**
   * Prepare workflow data
   */
  private prepareWorkflowData(order: Order): any {
    return {
      orderId: order.id,
      status: order.status,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      customerPhone: order.customerPhone,
      specs: order.extractedSpec,
      pricing: order.pricingBreakdown,
      validation: order.validationResult,
    };
  }
}

