/**
 * Validation Configuration
 * 
 * All validation rules and constraints
 */

export const validationConfig = {
  // Valid sizes
  validSizes: [
    'business_card',
    '3.5x2',
    '2x3.5',
    'A4',
    '8.5x11',
    'letter',
    'A3',
    '11x17',
    'tabloid',
    'A5',
    '5.5x8.5',
    'poster',
    '18x24',
    '24x36',
    'large',
  ],

  // Valid paper types
  validPaperTypes: [
    'glossy',
    'matte',
    'cardstock',
    'recycled',
    'textured',
    'coated',
    'uncoated',
    'premium',
  ],

  // Valid finishing options
  validFinishingOptions: [
    'lamination',
    'binding',
    'folding',
    'cutting',
    'die_cutting',
    'embossing',
    'perforation',
    'scoring',
    'stapling',
  ],

  // Constraints
  constraints: {
    maxQuantity: 50000,
    minQuantity: 1,
    minResolutionDpi: 300,
    recommendedResolutionDpi: 600,
    minTurnaroundDays: 1,
  },

  // Confidence thresholds for validation
  confidenceThresholds: {
    quantity: 0.7,
    size: 0.7,
    paper_type: 0.6,
    color_mode: 0.7,
    finishing: 0.5,
    delivery_date: 0.6,
    overall: 0.65,
  },
};

