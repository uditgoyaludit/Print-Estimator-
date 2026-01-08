import { differenceInDays } from 'date-fns';
import { logger } from '../utils/logger';
import { ValidationError } from '../utils/errors';
import { ExtractedSpecs, PrintMethod, PricingBreakdown } from '../schema/order.schema';
import { pricingConfig } from './pricing.config';

/**
 * Pricing Engine
 * 
 * ZERO AI USAGE - PURE DETERMINISTIC BUSINESS LOGIC
 * 
 * Components:
 * - Material cost calculation
 * - Print method selection (digital vs offset)
 * - Setup cost calculation
 * - Finishing cost calculation
 * - Margin application
 * - Rush multiplier application
 */
export class PricingEngine {
  /**
   * Main entry point - calculate complete pricing breakdown
   */
  calculatePrice(specs: ExtractedSpecs): PricingBreakdown {
    logger.info('Calculating price', { specs });

    // Validate quantity
    if (!specs.quantity || specs.quantity <= 0) {
      throw new ValidationError('Quantity must be a positive number');
    }

    // Calculate each component
    const materialCost = this.calculateMaterialCost(specs);
    const printMethod = this.selectPrintMethod(specs.quantity);
    const setupCost = this.calculateSetupCost(printMethod);
    const finishingCost = this.calculateFinishingCost(specs.finishing, specs.quantity);
    
    // Calculate base price
    const basePrice = materialCost + setupCost + finishingCost;
    
    // Apply margin
    const margin = this.applyMargin(basePrice, specs.quantity);
    const priceWithMargin = basePrice + margin;
    
    // Apply rush multiplier
    const rushMultiplier = this.getRushMultiplier(specs.delivery_date);
    const finalPrice = priceWithMargin * rushMultiplier;

    const breakdown: PricingBreakdown = {
      materialCost: this.roundPrice(materialCost),
      printMethod,
      setupCost: this.roundPrice(setupCost),
      finishingCost: this.roundPrice(finishingCost),
      margin: this.roundPrice(margin),
      rushMultiplier,
      totalPrice: this.roundPrice(finalPrice),
      breakdown: {
        basePrice: this.roundPrice(basePrice),
        priceWithMargin: this.roundPrice(priceWithMargin),
        finalPrice: this.roundPrice(finalPrice),
      },
      calculatedAt: new Date(),
    };

    logger.info('Price calculated', { breakdown });

    return breakdown;
  }

  /**
   * Calculate material cost based on paper type, size, color mode, and quantity
   */
  private calculateMaterialCost(specs: ExtractedSpecs): number {
    const { paper_type, size, color_mode, quantity } = specs;

    // Find material cost rule for paper type
    const materialRule = pricingConfig.materialCosts.find(
      rule => this.normalizePaperType(rule.paperType) === this.normalizePaperType(paper_type)
    );

    const baseCostPerUnit = materialRule?.baseCostPerUnit || 0.12;

    // Get size multiplier
    const normalizedSize = this.normalizeSize(size);
    const sizeMultiplier = materialRule?.sizeMultipliers[normalizedSize] || pricingConfig.defaults.sizeMultiplier;

    // Get color mode multiplier
    const colorMultiplier = pricingConfig.colorModeMultipliers[color_mode] || pricingConfig.defaults.colorModeMultiplier;

    // Calculate total material cost
    const materialCost = baseCostPerUnit * sizeMultiplier * colorMultiplier * quantity!;

    logger.debug('Material cost calculated', {
      baseCostPerUnit,
      sizeMultiplier,
      colorMultiplier,
      quantity,
      materialCost,
    });

    return materialCost;
  }

  /**
   * Select print method based on quantity
   * Rule: < 500 = digital, >= 500 = offset
   */
  selectPrintMethod(quantity: number): PrintMethod {
    if (quantity < pricingConfig.printMethodThreshold.offsetMinQuantity) {
      return 'digital';
    }
    return 'offset';
  }

  /**
   * Calculate setup cost based on print method
   */
  private calculateSetupCost(printMethod: PrintMethod): number {
    const setupRule = pricingConfig.setupCosts.find(rule => rule.printMethod === printMethod);
    return setupRule?.baseCost || 0;
  }

  /**
   * Calculate finishing cost based on selected finishing options
   */
  private calculateFinishingCost(finishing: string[], quantity: number): number {
    if (!finishing || finishing.length === 0) {
      return 0;
    }

    let totalFinishingCost = 0;

    for (const finishType of finishing) {
      const normalizedType = this.normalizeFinishingType(finishType);
      const finishRule = pricingConfig.finishingCosts.find(
        rule => this.normalizeFinishingType(rule.finishingType) === normalizedType
      );

      if (finishRule) {
        totalFinishingCost += finishRule.costPerUnit * quantity;
      } else {
        logger.warn('Unknown finishing type', { finishType });
      }
    }

    return totalFinishingCost;
  }

  /**
   * Apply margin based on quantity tiers
   */
  private applyMargin(basePrice: number, quantity: number): number {
    const marginRule = pricingConfig.marginRules.find(
      rule => quantity >= rule.minQuantity && quantity <= rule.maxQuantity
    );

    const marginPercentage = marginRule?.marginPercentage || 30;
    const margin = basePrice * (marginPercentage / 100);

    logger.debug('Margin applied', { basePrice, marginPercentage, margin });

    return margin;
  }

  /**
   * Get rush multiplier based on delivery date
   */
  getRushMultiplier(deliveryDate: string | null): number {
    if (!deliveryDate) {
      // No rush - standard delivery
      return 1.0;
    }

    const daysUntilDelivery = this.calculateDays(deliveryDate);

    // If delivery date is in the past, treat as immediate rush
    if (daysUntilDelivery < 0) {
      logger.warn('Delivery date is in the past', { deliveryDate });
      return pricingConfig.rushMultipliers[0].multiplier;
    }

    const rushRule = pricingConfig.rushMultipliers.find(
      rule => daysUntilDelivery >= rule.minDays && daysUntilDelivery <= rule.maxDays
    );

    const multiplier = rushRule?.multiplier || 1.0;

    logger.debug('Rush multiplier calculated', { deliveryDate, daysUntilDelivery, multiplier });

    return multiplier;
  }

  /**
   * Calculate days until delivery
   */
  private calculateDays(deliveryDate: string): number {
    try {
      const targetDate = new Date(deliveryDate);
      const today = new Date();
      return differenceInDays(targetDate, today);
    } catch (error) {
      logger.error('Failed to parse delivery date', { deliveryDate, error });
      return 0;
    }
  }

  /**
   * Normalize paper type for matching
   */
  private normalizePaperType(paperType: string): string {
    return paperType.toLowerCase().replace(/[\s-_]/g, '');
  }

  /**
   * Normalize size for matching
   */
  private normalizeSize(size: string): string {
    const normalized = size.toLowerCase().replace(/[\s]/g, '');
    
    // Map common variations
    const sizeMap: Record<string, string> = {
      '3.5x2': 'business_card',
      '2x3.5': 'business_card',
      '8.5x11': 'A4',
      '11x8.5': 'A4',
      '11x17': 'A3',
      '17x11': 'A3',
    };

    return sizeMap[normalized] || normalized;
  }

  /**
   * Normalize finishing type for matching
   */
  private normalizeFinishingType(finishingType: string): string {
    return finishingType.toLowerCase().replace(/[\s-]/g, '_');
  }

  /**
   * Round price to 2 decimal places
   */
  private roundPrice(price: number): number {
    return Math.round(price * 100) / 100;
  }
}

