import { PricingEngine } from '../src/pricing/pricing.engine';
import { ExtractedSpecs } from '../src/schema/order.schema';

describe('PricingEngine', () => {
  let pricingEngine: PricingEngine;

  beforeEach(() => {
    pricingEngine = new PricingEngine();
  });

  describe('selectPrintMethod', () => {
    it('should select digital print for quantity < 500', () => {
      const method = pricingEngine.selectPrintMethod(100);
      expect(method).toBe('digital');
    });

    it('should select digital print for quantity = 499', () => {
      const method = pricingEngine.selectPrintMethod(499);
      expect(method).toBe('digital');
    });

    it('should select offset print for quantity = 500', () => {
      const method = pricingEngine.selectPrintMethod(500);
      expect(method).toBe('offset');
    });

    it('should select offset print for quantity > 500', () => {
      const method = pricingEngine.selectPrintMethod(1000);
      expect(method).toBe('offset');
    });
  });

  describe('getRushMultiplier', () => {
    it('should return 2.0 for next day delivery', () => {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const multiplier = pricingEngine.getRushMultiplier(tomorrow.toISOString());
      expect(multiplier).toBe(2.0);
    });

    it('should return 1.5 for 3-day delivery', () => {
      const future = new Date();
      future.setDate(future.getDate() + 3);
      const multiplier = pricingEngine.getRushMultiplier(future.toISOString());
      expect(multiplier).toBe(1.5);
    });

    it('should return 1.2 for 7-day delivery', () => {
      const future = new Date();
      future.setDate(future.getDate() + 7);
      const multiplier = pricingEngine.getRushMultiplier(future.toISOString());
      expect(multiplier).toBe(1.2);
    });

    it('should return 1.0 for 10-day delivery', () => {
      const future = new Date();
      future.setDate(future.getDate() + 10);
      const multiplier = pricingEngine.getRushMultiplier(future.toISOString());
      expect(multiplier).toBe(1.0);
    });

    it('should return 1.0 when delivery date is null', () => {
      const multiplier = pricingEngine.getRushMultiplier(null);
      expect(multiplier).toBe(1.0);
    });
  });

  describe('calculatePrice', () => {
    it('should calculate price for basic business cards', () => {
      const specs: ExtractedSpecs = {
        product_type: 'business_card',
        quantity: 100,
        size: '3.5x2',
        paper_type: 'matte',
        color_mode: 'full_color',
        finishing: [],
        delivery_date: null,
        artwork_resolution_dpi: 300,
        confidence: {
          product_type: 0.9,
          quantity: 0.9,
          size: 0.9,
          paper_type: 0.9,
          color_mode: 0.9,
          finishing: 0.9,
          delivery_date: 0.9,
        },
      };

      const pricing = pricingEngine.calculatePrice(specs);

      expect(pricing.printMethod).toBe('digital');
      expect(pricing.setupCost).toBe(25);
      expect(pricing.rushMultiplier).toBe(1.0);
      expect(pricing.totalPrice).toBeGreaterThan(0);
      expect(pricing.breakdown.finalPrice).toBe(pricing.totalPrice);
    });

    it('should calculate price with finishing options', () => {
      const specs: ExtractedSpecs = {
        product_type: 'brochure',
        quantity: 200,
        size: 'A4',
        paper_type: 'glossy',
        color_mode: 'full_color',
        finishing: ['lamination', 'folding'],
        delivery_date: null,
        artwork_resolution_dpi: 300,
        confidence: {
          product_type: 0.9,
          quantity: 0.9,
          size: 0.9,
          paper_type: 0.9,
          color_mode: 0.9,
          finishing: 0.9,
          delivery_date: 0.9,
        },
      };

      const pricing = pricingEngine.calculatePrice(specs);

      expect(pricing.finishingCost).toBeGreaterThan(0);
      expect(pricing.totalPrice).toBeGreaterThan(0);
    });

    it('should apply rush multiplier for urgent delivery', () => {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);

      const specs: ExtractedSpecs = {
        product_type: 'flyer',
        quantity: 100,
        size: 'A4',
        paper_type: 'matte',
        color_mode: 'full_color',
        finishing: [],
        delivery_date: tomorrow.toISOString(),
        artwork_resolution_dpi: 300,
        confidence: {
          product_type: 0.9,
          quantity: 0.9,
          size: 0.9,
          paper_type: 0.9,
          color_mode: 0.9,
          finishing: 0.9,
          delivery_date: 0.9,
        },
      };

      const pricing = pricingEngine.calculatePrice(specs);

      expect(pricing.rushMultiplier).toBe(2.0);
      expect(pricing.breakdown.finalPrice).toBeGreaterThan(pricing.breakdown.priceWithMargin);
    });

    it('should use offset printing for large quantities', () => {
      const specs: ExtractedSpecs = {
        product_type: 'poster',
        quantity: 1000,
        size: 'A3',
        paper_type: 'glossy',
        color_mode: 'full_color',
        finishing: [],
        delivery_date: null,
        artwork_resolution_dpi: 600,
        confidence: {
          product_type: 0.9,
          quantity: 0.9,
          size: 0.9,
          paper_type: 0.9,
          color_mode: 0.9,
          finishing: 0.9,
          delivery_date: 0.9,
        },
      };

      const pricing = pricingEngine.calculatePrice(specs);

      expect(pricing.printMethod).toBe('offset');
      expect(pricing.setupCost).toBe(150);
    });

    it('should throw error for invalid quantity', () => {
      const specs: ExtractedSpecs = {
        product_type: 'business_card',
        quantity: 0,
        size: '3.5x2',
        paper_type: 'matte',
        color_mode: 'full_color',
        finishing: [],
        delivery_date: null,
        artwork_resolution_dpi: 300,
        confidence: {
          product_type: 0.9,
          quantity: 0.9,
          size: 0.9,
          paper_type: 0.9,
          color_mode: 0.9,
          finishing: 0.9,
          delivery_date: 0.9,
        },
      };

      expect(() => pricingEngine.calculatePrice(specs)).toThrow();
    });

    it('should apply black and white discount', () => {
      const colorSpecs: ExtractedSpecs = {
        product_type: 'business_card',
        quantity: 100,
        size: '3.5x2',
        paper_type: 'matte',
        color_mode: 'full_color',
        finishing: [],
        delivery_date: null,
        artwork_resolution_dpi: 300,
        confidence: {
          product_type: 0.9,
          quantity: 0.9,
          size: 0.9,
          paper_type: 0.9,
          color_mode: 0.9,
          finishing: 0.9,
          delivery_date: 0.9,
        },
      };

      const bwSpecs: ExtractedSpecs = {
        ...colorSpecs,
        color_mode: 'black_white',
      };

      const colorPricing = pricingEngine.calculatePrice(colorSpecs);
      const bwPricing = pricingEngine.calculatePrice(bwSpecs);

      expect(bwPricing.materialCost).toBeLessThan(colorPricing.materialCost);
    });
  });
});

