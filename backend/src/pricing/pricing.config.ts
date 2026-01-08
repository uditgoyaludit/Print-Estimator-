/**
 * Pricing Configuration
 * 
 * All pricing rules and constants are defined here
 * This configuration is deterministic and testable
 */

export interface MaterialCostRule {
  paperType: string;
  baseCostPerUnit: number;
  sizeMultipliers: Record<string, number>;
}

export interface SetupCostRule {
  printMethod: 'digital' | 'offset';
  baseCost: number;
}

export interface FinishingCostRule {
  finishingType: string;
  costPerUnit: number;
}

export interface MarginRule {
  minQuantity: number;
  maxQuantity: number;
  marginPercentage: number;
}

export interface RushMultiplierRule {
  minDays: number;
  maxDays: number;
  multiplier: number;
}

export const pricingConfig = {
  // Material costs per paper type
  materialCosts: [
    {
      paperType: 'glossy',
      baseCostPerUnit: 0.15,
      sizeMultipliers: {
        'business_card': 1.0,
        '3.5x2': 1.0,
        'A4': 2.5,
        '8.5x11': 2.5,
        'A3': 4.0,
        '11x17': 4.0,
        'poster': 6.0,
        'large': 6.0,
      },
    },
    {
      paperType: 'matte',
      baseCostPerUnit: 0.12,
      sizeMultipliers: {
        'business_card': 1.0,
        '3.5x2': 1.0,
        'A4': 2.5,
        '8.5x11': 2.5,
        'A3': 4.0,
        '11x17': 4.0,
        'poster': 6.0,
        'large': 6.0,
      },
    },
    {
      paperType: 'cardstock',
      baseCostPerUnit: 0.25,
      sizeMultipliers: {
        'business_card': 1.0,
        '3.5x2': 1.0,
        'A4': 2.5,
        '8.5x11': 2.5,
        'A3': 4.0,
        '11x17': 4.0,
        'poster': 6.0,
        'large': 6.0,
      },
    },
  ] as MaterialCostRule[],

  // Setup costs per print method
  setupCosts: [
    { printMethod: 'digital', baseCost: 25.0 },
    { printMethod: 'offset', baseCost: 150.0 },
  ] as SetupCostRule[],

  // Finishing costs
  finishingCosts: [
    { finishingType: 'lamination', costPerUnit: 0.20 },
    { finishingType: 'binding', costPerUnit: 1.50 },
    { finishingType: 'folding', costPerUnit: 0.10 },
    { finishingType: 'cutting', costPerUnit: 0.05 },
    { finishingType: 'die_cutting', costPerUnit: 0.30 },
    { finishingType: 'embossing', costPerUnit: 0.50 },
  ] as FinishingCostRule[],

  // Margin rules based on quantity
  marginRules: [
    { minQuantity: 0, maxQuantity: 100, marginPercentage: 50 },
    { minQuantity: 101, maxQuantity: 500, marginPercentage: 40 },
    { minQuantity: 501, maxQuantity: 1000, marginPercentage: 35 },
    { minQuantity: 1001, maxQuantity: 5000, marginPercentage: 30 },
    { minQuantity: 5001, maxQuantity: Infinity, marginPercentage: 25 },
  ] as MarginRule[],

  // Rush delivery multipliers based on days until delivery
  rushMultipliers: [
    { minDays: 0, maxDays: 1, multiplier: 2.0 },
    { minDays: 2, maxDays: 4, multiplier: 1.5 },
    { minDays: 5, maxDays: 7, multiplier: 1.2 },
    { minDays: 8, maxDays: Infinity, multiplier: 1.0 },
  ] as RushMultiplierRule[],

  // Print method selection threshold
  printMethodThreshold: {
    digitalMaxQuantity: 499,
    offsetMinQuantity: 500,
  },

  // Color mode multipliers
  colorModeMultipliers: {
    full_color: 1.0,
    black_white: 0.6,
    spot_color: 0.8,
  },

  // Default values
  defaults: {
    paperType: 'matte',
    sizeMultiplier: 1.0,
    colorModeMultiplier: 1.0,
  },
};

