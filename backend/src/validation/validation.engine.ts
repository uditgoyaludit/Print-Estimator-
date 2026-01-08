import { logger } from '../utils/logger';
import { ExtractedSpecs, ValidationResult, ValidationIssue, ValidationStatus } from '../schema/order.schema';
import { validationConfig } from './validation.config';

/**
 * Validation Engine
 * 
 * Validates orders against:
 * - Missing critical specifications
 * - Invalid sizes
 * - Low-resolution artwork
 * - Machine capability constraints
 * - Turnaround feasibility
 */
export class ValidationEngine {
  /**
   * Main validation entry point
   */
  validate(specs: ExtractedSpecs, rawInput?: any): ValidationResult {
    logger.info('Starting validation', { specs });

    const issues: ValidationIssue[] = [];

    // Run all validation checks
    this.validateQuantity(specs, issues);
    this.validateSize(specs, issues);
    this.validatePaperType(specs, issues);
    this.validateArtworkResolution(specs, issues);
    this.validateDeliveryDate(specs, issues);
    this.validateFinishing(specs, issues);
    this.validateConfidenceScores(specs, issues);

    // Determine final status
    const status = this.determineStatus(issues);

    const result: ValidationResult = {
      status,
      issues,
      validatedAt: new Date(),
    };

    logger.info('Validation complete', { status, issueCount: issues.length });

    return result;
  }

  /**
   * Validate quantity
   */
  private validateQuantity(specs: ExtractedSpecs, issues: ValidationIssue[]): void {
    if (!specs.quantity || specs.quantity <= 0) {
      issues.push({
        type: 'missing_spec',
        field: 'quantity',
        message: 'Quantity is required and must be positive',
        severity: 'high',
        suggestedAction: 'Contact customer to specify quantity',
      });
      return;
    }

    // Check if quantity exceeds maximum
    if (specs.quantity > validationConfig.constraints.maxQuantity) {
      issues.push({
        type: 'exceeds_capacity',
        field: 'quantity',
        message: `Quantity ${specs.quantity} exceeds maximum capacity of ${validationConfig.constraints.maxQuantity}`,
        severity: 'high',
        suggestedAction: 'Split order into multiple batches or escalate to manager',
      });
    }

    // Check confidence score
    if (specs.confidence.quantity < validationConfig.confidenceThresholds.quantity) {
      issues.push({
        type: 'low_confidence',
        field: 'quantity',
        message: `Low confidence in extracted quantity (${(specs.confidence.quantity * 100).toFixed(0)}%)`,
        severity: 'medium',
        suggestedAction: 'Verify quantity with customer',
      });
    }
  }

  /**
   * Validate size
   */
  private validateSize(specs: ExtractedSpecs, issues: ValidationIssue[]): void {
    if (!specs.size || specs.size.trim() === '') {
      issues.push({
        type: 'missing_spec',
        field: 'size',
        message: 'Size specification is required',
        severity: 'high',
        suggestedAction: 'Contact customer to specify size',
      });
      return;
    }

    const normalizedSize = this.normalizeSize(specs.size);
    const validSize = validationConfig.validSizes.some(
      valid => this.normalizeSize(valid) === normalizedSize
    );

    if (!validSize) {
      issues.push({
        type: 'invalid_size',
        field: 'size',
        message: `Size "${specs.size}" is not a standard size`,
        severity: 'medium',
        suggestedAction: 'Verify if custom size is acceptable or suggest standard size',
      });
    }

    // Check confidence
    if (specs.confidence.size < validationConfig.confidenceThresholds.size) {
      issues.push({
        type: 'low_confidence',
        field: 'size',
        message: `Low confidence in extracted size (${(specs.confidence.size * 100).toFixed(0)}%)`,
        severity: 'medium',
        suggestedAction: 'Verify size with customer',
      });
    }
  }

  /**
   * Validate paper type
   */
  private validatePaperType(specs: ExtractedSpecs, issues: ValidationIssue[]): void {
    if (!specs.paper_type || specs.paper_type.trim() === '') {
      issues.push({
        type: 'missing_spec',
        field: 'paper_type',
        message: 'Paper type is required',
        severity: 'high',
        suggestedAction: 'Contact customer to specify paper type',
      });
      return;
    }

    const normalizedPaperType = this.normalizePaperType(specs.paper_type);
    const validPaperType = validationConfig.validPaperTypes.some(
      valid => this.normalizePaperType(valid) === normalizedPaperType
    );

    if (!validPaperType) {
      issues.push({
        type: 'invalid_paper_type',
        field: 'paper_type',
        message: `Paper type "${specs.paper_type}" may not be available`,
        severity: 'medium',
        suggestedAction: 'Check inventory or suggest alternative paper type',
      });
    }

    // Check confidence
    if (specs.confidence.paper_type < validationConfig.confidenceThresholds.paper_type) {
      issues.push({
        type: 'low_confidence',
        field: 'paper_type',
        message: `Low confidence in extracted paper type (${(specs.confidence.paper_type * 100).toFixed(0)}%)`,
        severity: 'medium',
        suggestedAction: 'Verify paper type with customer',
      });
    }
  }

  /**
   * Validate artwork resolution
   */
  private validateArtworkResolution(specs: ExtractedSpecs, issues: ValidationIssue[]): void {
    if (!specs.artwork_resolution_dpi) {
      // Missing DPI info - flag as medium issue if confidence is low
      if (specs.confidence.product_type < 0.8) {
        issues.push({
          type: 'missing_spec',
          field: 'artwork_resolution_dpi',
          message: 'Artwork resolution (DPI) not specified',
          severity: 'low',
          suggestedAction: 'Request artwork file for quality check',
        });
      }
      return;
    }

    // Check if resolution is too low
    if (specs.artwork_resolution_dpi < validationConfig.constraints.minResolutionDpi) {
      issues.push({
        type: 'low_resolution',
        field: 'artwork_resolution_dpi',
        message: `Artwork resolution ${specs.artwork_resolution_dpi} DPI is below minimum ${validationConfig.constraints.minResolutionDpi} DPI`,
        severity: 'high',
        suggestedAction: 'Request higher resolution artwork or warn customer about quality',
      });
    }
  }

  /**
   * Validate delivery date feasibility
   */
  private validateDeliveryDate(specs: ExtractedSpecs, issues: ValidationIssue[]): void {
    if (!specs.delivery_date) {
      // No delivery date specified - not critical
      return;
    }

    const daysUntilDelivery = this.calculateDaysUntilDelivery(specs.delivery_date);

    // Check if delivery date is in the past
    if (daysUntilDelivery < 0) {
      issues.push({
        type: 'invalid_delivery_date',
        field: 'delivery_date',
        message: 'Delivery date is in the past',
        severity: 'high',
        suggestedAction: 'Contact customer to update delivery date',
      });
      return;
    }

    // Check if turnaround is too short
    if (daysUntilDelivery < validationConfig.constraints.minTurnaroundDays) {
      issues.push({
        type: 'infeasible_turnaround',
        field: 'delivery_date',
        message: `Delivery in ${daysUntilDelivery} days may not be feasible (minimum ${validationConfig.constraints.minTurnaroundDays} days)`,
        severity: 'high',
        suggestedAction: 'Check production capacity or negotiate delivery date',
      });
    }

    // Check confidence
    if (specs.confidence.delivery_date < validationConfig.confidenceThresholds.delivery_date) {
      issues.push({
        type: 'low_confidence',
        field: 'delivery_date',
        message: `Low confidence in extracted delivery date (${(specs.confidence.delivery_date * 100).toFixed(0)}%)`,
        severity: 'low',
        suggestedAction: 'Confirm delivery date with customer',
      });
    }
  }

  /**
   * Validate finishing options
   */
  private validateFinishing(specs: ExtractedSpecs, issues: ValidationIssue[]): void {
    if (!specs.finishing || specs.finishing.length === 0) {
      // No finishing is okay
      return;
    }

    // Check if finishing options are valid
    for (const finish of specs.finishing) {
      const normalizedFinish = this.normalizeFinishing(finish);
      const validFinish = validationConfig.validFinishingOptions.some(
        valid => this.normalizeFinishing(valid) === normalizedFinish
      );

      if (!validFinish) {
        issues.push({
          type: 'invalid_finishing',
          field: 'finishing',
          message: `Finishing option "${finish}" may not be available`,
          severity: 'medium',
          suggestedAction: 'Check if finishing option is available or suggest alternative',
        });
      }
    }

    // Check confidence
    if (specs.confidence.finishing < validationConfig.confidenceThresholds.finishing) {
      issues.push({
        type: 'low_confidence',
        field: 'finishing',
        message: `Low confidence in extracted finishing options (${(specs.confidence.finishing * 100).toFixed(0)}%)`,
        severity: 'low',
        suggestedAction: 'Verify finishing options with customer',
      });
    }
  }

  /**
   * Validate overall confidence scores
   */
  private validateConfidenceScores(specs: ExtractedSpecs, issues: ValidationIssue[]): void {
    const avgConfidence = this.calculateAverageConfidence(specs.confidence);

    if (avgConfidence < validationConfig.confidenceThresholds.overall) {
      issues.push({
        type: 'low_overall_confidence',
        field: 'confidence',
        message: `Overall extraction confidence is low (${(avgConfidence * 100).toFixed(0)}%)`,
        severity: 'medium',
        suggestedAction: 'Review all extracted specifications with customer',
      });
    }
  }

  /**
   * Determine final validation status based on issues
   */
  private determineStatus(issues: ValidationIssue[]): ValidationStatus {
    const highSeverityIssues = issues.filter(i => i.severity === 'high');
    const mediumSeverityIssues = issues.filter(i => i.severity === 'medium');

    // Any high severity issues require review
    if (highSeverityIssues.length > 0) {
      return 'needs_review';
    }

    // Multiple medium issues also require review
    if (mediumSeverityIssues.length >= 3) {
      return 'needs_review';
    }

    // Some medium issues but not critical
    if (mediumSeverityIssues.length > 0) {
      return 'needs_review';
    }

    // No issues or only low severity issues
    return 'auto_approve';
  }

  /**
   * Calculate days until delivery
   */
  private calculateDaysUntilDelivery(deliveryDate: string): number {
    try {
      const targetDate = new Date(deliveryDate);
      const today = new Date();
      const diffTime = targetDate.getTime() - today.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return diffDays;
    } catch (error) {
      logger.error('Failed to parse delivery date', { deliveryDate, error });
      return -1;
    }
  }

  /**
   * Calculate average confidence score
   */
  private calculateAverageConfidence(confidence: any): number {
    const scores = Object.values(confidence).filter(v => typeof v === 'number') as number[];
    if (scores.length === 0) return 0;
    return scores.reduce((sum, score) => sum + score, 0) / scores.length;
  }

  /**
   * Normalization helpers
   */
  private normalizeSize(size: string): string {
    return size.toLowerCase().replace(/[\s-_]/g, '');
  }

  private normalizePaperType(paperType: string): string {
    return paperType.toLowerCase().replace(/[\s-_]/g, '');
  }

  private normalizeFinishing(finishing: string): string {
    return finishing.toLowerCase().replace(/[\s-]/g, '_');
  }
}

