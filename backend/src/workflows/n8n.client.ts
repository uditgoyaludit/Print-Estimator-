import axios, { AxiosInstance } from 'axios';
import { config } from '../config';
import { logger } from '../utils/logger';
import { ExternalServiceError } from '../utils/errors';
import { WorkflowState } from '../schema/order.schema';

export interface WorkflowTriggerPayload {
  orderId: string;
  workflowType: string;
  orderData: any;
}

export interface WorkflowExecutionResponse {
  executionId: string;
  workflowId: string;
  status: string;
}

export interface WorkflowCallbackPayload {
  executionId: string;
  orderId: string;
  action: string;
  data: any;
}

/**
 * n8n Workflow Client
 * 
 * Handles integration with n8n workflow orchestration
 * - Trigger workflows via webhook
 * - Handle callbacks from n8n
 * - Track execution state
 */
export class N8nWorkflowClient {
  private client: AxiosInstance;
  private webhookUrl: string;

  constructor() {
    this.webhookUrl = config.n8n.webhookUrl;
    this.client = axios.create({
      baseURL: this.webhookUrl,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }

  /**
   * Trigger a workflow by webhook
   */
  async triggerWorkflow(
    workflowType: string,
    payload: WorkflowTriggerPayload
  ): Promise<{ executionId: string; resumeUrl?: string }> {
    try {
      logger.info('Triggering n8n workflow', { workflowType, orderId: payload.orderId });

      const webhookPath = this.getWebhookPath(workflowType);
      
      const response = await this.client.post(webhookPath, payload);

      const executionId = response.data?.executionId || response.data?.workflowExecutionId || 'unknown';
      const resumeUrl = response.data?.resumeUrl || null;

      logger.info('Workflow triggered successfully', {
        workflowType,
        orderId: payload.orderId,
        executionId,
        resumeUrl,
      });

      return { executionId, resumeUrl };
    } catch (error) {
      logger.error('Failed to trigger workflow', { workflowType, error });
      throw new ExternalServiceError(`Failed to trigger n8n workflow: ${(error as Error).message}`);
    }
  }

  /**
   * Handle callback from n8n workflow
   */
  async handleCallback(callback: WorkflowCallbackPayload): Promise<void> {
    logger.info('Received n8n callback', {
      executionId: callback.executionId,
      orderId: callback.orderId,
      action: callback.action,
    });

    // This will be handled by the API layer
    // The callback updates the order state in the database
  }

  /**
   * Get workflow execution status (if n8n API is available)
   */
  async getExecutionStatus(executionId: string): Promise<WorkflowState | null> {
    try {
      // Note: This requires n8n API access, which may need authentication
      // For now, we'll return null and rely on callbacks
      logger.warn('Execution status check not implemented - requires n8n API access', {
        executionId,
      });
      return null;
    } catch (error) {
      logger.error('Failed to get execution status', { executionId, error });
      return null;
    }
  }

  /**
   * Trigger auto-approve workflow
   */
  async triggerAutoApprove(orderId: string, orderData: any): Promise<{ executionId: string; resumeUrl?: string }> {
    return await this.triggerWorkflow('auto-approve', {
      orderId,
      workflowType: 'auto-approve',
      orderData,
    });
  }

  /**
   * Trigger needs-review workflow
   */
  async triggerNeedsReview(orderId: string, orderData: any): Promise<{ executionId: string; resumeUrl?: string }> {
    return await this.triggerWorkflow('needs-review', {
      orderId,
      workflowType: 'needs-review',
      orderData,
    });
  }

  /**
   * Trigger rejected workflow
   */
  async triggerRejected(orderId: string, orderData: any): Promise<{ executionId: string; resumeUrl?: string }> {
    return await this.triggerWorkflow('rejected', {
      orderId,
      workflowType: 'rejected',
      orderData,
    });
  }

  /**
   * Trigger high-value escalation workflow
   */
  async triggerHighValueEscalation(orderId: string, orderData: any): Promise<{ executionId: string; resumeUrl?: string }> {
    return await this.triggerWorkflow('high-value-escalation', {
      orderId,
      workflowType: 'high-value-escalation',
      orderData,
    });
  }

  /**
   * Resume workflow waiting for customer response
   */
  async resumeCustomerResponse(resumeUrl: string, orderId: string, action: string): Promise<void> {
    try {
      logger.info('Resuming n8n workflow for customer response', { orderId, action, resumeUrl });
      
      // Extract just the path from the full URL if needed
      const url = new URL(resumeUrl);
      const resumePath = url.pathname;
      
      await this.client.post(resumePath, {
        orderId,
        action,
      });
      
      logger.info('Successfully resumed n8n workflow', { orderId, action });
    } catch (error) {
      // Log but don't fail the request if n8n is unreachable or workflow already ended
      logger.warn('Failed to resume n8n workflow', { orderId, error: (error as Error).message });
    }
  }

  /**
   * Get webhook path for workflow type
   */
  private getWebhookPath(workflowType: string): string {
    const webhookPaths: Record<string, string> = {
      'auto-approve': '/webhook/auto-approve',
      'needs-review': '/webhook/needs-review',
      'rejected': '/webhook/rejected',
      'high-value-escalation': '/webhook/high-value-escalation',
    };

    return webhookPaths[workflowType] || `/webhook/${workflowType}`;
  }
}

