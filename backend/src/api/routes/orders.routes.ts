import { Router, Request, Response, NextFunction } from 'express';
import { OrderService } from '../../services/order.service';
import { upload } from '../middleware/upload.middleware';
import { logger } from '../../utils/logger';
import {
  OrderIntakeRequestSchema,
  OrderApproveRequestSchema,
  OrderRejectRequestSchema,
} from '../../schema/order.schema';

const router = Router();
const orderService = new OrderService();

/**
 * POST /api/v1/orders/intake
 * 
 * Create a new order from various input types
 */
router.post('/intake', upload.single('file'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { type, content, customerName, customerEmail, customerPhone } = req.body;

    // Validate request
    const validatedData = OrderIntakeRequestSchema.parse({ type, content, customerName, customerEmail, customerPhone });

    // Prepare order input
    const orderInput: any = {
      type: validatedData.type,
      content: validatedData.content,
      customerName: validatedData.customerName,
      customerEmail: validatedData.customerEmail,
      customerPhone: validatedData.customerPhone,
      file: req.file,
    };

    const order = await orderService.processIntake(orderInput);

    res.status(201).json({
      success: true,
      data: {
        orderId: order.id,
        status: order.status,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/orders/estimate
 * 
 * Process complete estimate (intake + extract + price + validate + workflow)
 */
router.post('/estimate', upload.single('file'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { type, content, customerName, customerEmail, customerPhone } = req.body;

    const validatedData = OrderIntakeRequestSchema.parse({ type, content, customerName, customerEmail, customerPhone });

    const orderInput: any = {
      type: validatedData.type,
      content: validatedData.content,
      customerName: validatedData.customerName,
      customerEmail: validatedData.customerEmail,
      customerPhone: validatedData.customerPhone,
      file: req.file,
    };

    const order = await orderService.processCompleteEstimate(orderInput);

    res.status(200).json({
      success: true,
      data: {
        orderId: order.id,
        status: order.status,
        extractedSpecs: order.extractedSpec,
        pricingBreakdown: order.pricingBreakdown,
        validationResult: order.validationResult,
        workflowState: order.workflowState,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/orders/:id
 * 
 * Get order by ID with full details
 */
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;

    const order = await orderService.getOrderById(id);
    const auditLogs = await orderService['orderRepo'].getAuditLogs(id);

    res.status(200).json({
      success: true,
      data: {
        order,
        timeline: auditLogs,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/orders/:id/status
 * 
 * Get order status
 */
router.get('/:id/status', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;

    const order = await orderService.getOrderById(id);

    res.status(200).json({
      success: true,
      data: {
        orderId: order.id,
        status: order.status,
        currentStep: order.workflowState?.currentStep,
        workflowState: order.workflowState,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/orders
 * 
 * Get all orders with pagination
 */
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const limit = parseInt(req.query.limit as string) || 100;
    const offset = parseInt(req.query.offset as string) || 0;

    const orders = await orderService.getAllOrders(limit, offset);

    res.status(200).json({
      success: true,
      data: {
        orders,
        pagination: {
          limit,
          offset,
          total: orders.length,
        },
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/orders/:id/approve
 * 
 * Approve an order
 */
router.post('/:id/approve', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const validatedData = OrderApproveRequestSchema.parse(req.body);

    const order = await orderService.approveOrder(
      id,
      validatedData.approver,
      validatedData.notes
    );

    res.status(200).json({
      success: true,
      data: {
        orderId: order.id,
        status: order.status,
        workflowTriggered: true,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/orders/:id/reject
 * 
 * Reject an order
 */
router.post('/:id/reject', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const validatedData = OrderRejectRequestSchema.parse(req.body);

    const order = await orderService.rejectOrder(
      id,
      validatedData.reason,
      validatedData.rejectedBy
    );

    res.status(200).json({
      success: true,
      data: {
        orderId: order.id,
        status: order.status,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/orders/:id/extract
 * 
 * Extract specifications for an existing order
 */
router.post('/:id/extract', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const order = await orderService.extractSpecifications(id);

    res.status(200).json({
      success: true,
      data: {
        orderId: order.id,
        extractedSpecs: order.extractedSpec,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/orders/:id/price
 * 
 * Calculate pricing for an order
 */
router.post('/:id/price', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const order = await orderService.calculatePricing(id);

    res.status(200).json({
      success: true,
      data: {
        orderId: order.id,
        pricingBreakdown: order.pricingBreakdown,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/orders/:id/validate
 * 
 * Validate an order
 */
router.post('/:id/validate', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const order = await orderService.validateOrder(id);

    res.status(200).json({
      success: true,
      data: {
        orderId: order.id,
        validationResult: order.validationResult,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;

