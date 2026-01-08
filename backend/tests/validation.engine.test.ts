import { ValidationEngine } from '../src/validation/validation.engine';
import { ExtractedSpecs } from '../src/schema/order.schema';

describe('ValidationEngine', () => {
  let validationEngine: ValidationEngine;

  beforeEach(() => {
    validationEngine = new ValidationEngine();
  });

  describe('validate - missing specs', () => {
    it('should flag missing quantity as high severity', () => {
      const specs: ExtractedSpecs = {
        product_type: 'business_card',
        quantity: null,
        size: '3.5x2',
        paper_type: 'matte',
        color_mode: 'full_color',
        finishing: [],
        delivery_date: null,
        artwork_resolution_dpi: 300,
        confidence: {
          product_type: 0.9,
          quantity: 0.3,
          size: 0.9,
          paper_type: 0.9,
          color_mode: 0.9,
          finishing: 0.9,
          delivery_date: 0.9,
        },
      };

      const result = validationEngine.validate(specs);

      expect(result.status).toBe('needs_review');
      expect(result.issues.some(i => i.field === 'quantity' && i.severity === 'high')).toBe(true);
    });

    it('should flag missing size as high severity', () => {
      const specs: ExtractedSpecs = {
        product_type: 'business_card',
        quantity: 100,
        size: '',
        paper_type: 'matte',
        color_mode: 'full_color',
        finishing: [],
        delivery_date: null,
        artwork_resolution_dpi: 300,
        confidence: {
          product_type: 0.9,
          quantity: 0.9,
          size: 0.3,
          paper_type: 0.9,
          color_mode: 0.9,
          finishing: 0.9,
          delivery_date: 0.9,
        },
      };

      const result = validationEngine.validate(specs);

      expect(result.status).toBe('needs_review');
      expect(result.issues.some(i => i.field === 'size' && i.severity === 'high')).toBe(true);
    });
  });

  describe('validate - artwork resolution', () => {
    it('should flag low resolution artwork (<300 DPI)', () => {
      const specs: ExtractedSpecs = {
        product_type: 'poster',
        quantity: 100,
        size: 'A3',
        paper_type: 'glossy',
        color_mode: 'full_color',
        finishing: [],
        delivery_date: null,
        artwork_resolution_dpi: 150,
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

      const result = validationEngine.validate(specs);

      expect(result.issues.some(i => i.type === 'low_resolution')).toBe(true);
      expect(result.status).toBe('needs_review');
    });

    it('should pass for adequate resolution (>=300 DPI)', () => {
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

      const result = validationEngine.validate(specs);

      expect(result.issues.some(i => i.type === 'low_resolution')).toBe(false);
    });
  });

  describe('validate - delivery date', () => {
    it('should flag delivery date in the past', () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);

      const specs: ExtractedSpecs = {
        product_type: 'flyer',
        quantity: 100,
        size: 'A4',
        paper_type: 'matte',
        color_mode: 'full_color',
        finishing: [],
        delivery_date: yesterday.toISOString(),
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

      const result = validationEngine.validate(specs);

      expect(result.issues.some(i => i.type === 'invalid_delivery_date')).toBe(true);
      expect(result.status).toBe('needs_review');
    });

    it('should flag infeasible turnaround time', () => {
      const tomorrow = new Date();
      tomorrow.setHours(tomorrow.getHours() + 12);

      const specs: ExtractedSpecs = {
        product_type: 'poster',
        quantity: 500,
        size: 'A3',
        paper_type: 'glossy',
        color_mode: 'full_color',
        finishing: ['lamination'],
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

      const result = validationEngine.validate(specs);

      expect(result.issues.some(i => i.type === 'infeasible_turnaround')).toBe(true);
    });
  });

  describe('validate - confidence scores', () => {
    it('should flag low confidence in extracted fields', () => {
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
          product_type: 0.5,
          quantity: 0.4,
          size: 0.3,
          paper_type: 0.6,
          color_mode: 0.5,
          finishing: 0.5,
          delivery_date: 0.5,
        },
      };

      const result = validationEngine.validate(specs);

      expect(result.issues.some(i => i.type === 'low_confidence')).toBe(true);
    });
  });

  describe('validate - status determination', () => {
    it('should auto-approve order with no issues', () => {
      const specs: ExtractedSpecs = {
        product_type: 'business_card',
        quantity: 100,
        size: '3.5x2',
        paper_type: 'matte',
        color_mode: 'full_color',
        finishing: [],
        delivery_date: null,
        artwork_resolution_dpi: 600,
        confidence: {
          product_type: 0.95,
          quantity: 0.95,
          size: 0.95,
          paper_type: 0.95,
          color_mode: 0.95,
          finishing: 0.95,
          delivery_date: 0.95,
        },
      };

      const result = validationEngine.validate(specs);

      expect(result.status).toBe('auto_approve');
      expect(result.issues.length).toBe(0);
    });

    it('should require review for high severity issues', () => {
      const specs: ExtractedSpecs = {
        product_type: 'poster',
        quantity: null,
        size: 'A3',
        paper_type: 'glossy',
        color_mode: 'full_color',
        finishing: [],
        delivery_date: null,
        artwork_resolution_dpi: 300,
        confidence: {
          product_type: 0.9,
          quantity: 0.2,
          size: 0.9,
          paper_type: 0.9,
          color_mode: 0.9,
          finishing: 0.9,
          delivery_date: 0.9,
        },
      };

      const result = validationEngine.validate(specs);

      expect(result.status).toBe('needs_review');
    });
  });

  describe('validate - size validation', () => {
    it('should accept standard sizes', () => {
      const standardSizes = ['A4', '8.5x11', 'business_card', '3.5x2'];

      standardSizes.forEach(size => {
        const specs: ExtractedSpecs = {
          product_type: 'test',
          quantity: 100,
          size,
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

        const result = validationEngine.validate(specs);
        expect(result.issues.some(i => i.type === 'invalid_size')).toBe(false);
      });
    });
  });
});

