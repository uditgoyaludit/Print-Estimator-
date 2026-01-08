import OpenAI from 'openai';
import { config } from '../config';
import { logger } from '../utils/logger';
import { ExternalServiceError, ValidationError } from '../utils/errors';
import {
  ExtractedSpecs,
  ExtractedSpecsSchema,
  InputType,
} from '../schema/order.schema';
import { ImageData } from '../intake/intake.service';

export interface ExtractionInput {
  type: InputType;
  text?: string;
  imageData?: ImageData;
}

export interface ExtractionResponse {
  specs: ExtractedSpecs;
  rawResponse: any;
  attempts: number;
}

/**
 * AI Extraction Service
 * 
 * STRICT BOUNDARIES - LLM ONLY DOES:
 * - Extract specifications from text/images
 * - Normalize synonyms
 * - Infer missing specs WITH confidence scores
 * 
 * LLM FORBIDDEN FROM:
 * - Price calculation
 * - Business rules
 * - Workflow decisions
 */
export class AIExtractionService {
  private openaiClient: OpenAI;
  private model: string;
  private maxRetries: number;

  constructor() {
    this.openaiClient = new OpenAI({
      apiKey: config.openai.apiKey,
      baseURL: config.openai.baseURL,
    });
    this.model = config.openai.model;
    this.maxRetries = config.openai.maxRetries;
  }

  /**
   * Main entry point for AI extraction
   */
  async extractSpecifications(input: ExtractionInput): Promise<ExtractionResponse> {
    logger.info('Starting AI extraction', { type: input.type });

    if (input.type === 'image' && input.imageData) {
      return await this.extractFromImage(input.imageData);
    } else if (input.text) {
      return await this.extractFromText(input.text);
    } else {
      throw new ValidationError('Invalid extraction input: no text or image data provided');
    }
  }

  /**
   * Extract specifications from text input
   */
  async extractFromText(text: string): Promise<ExtractionResponse> {
    let attempts = 0;
    let lastError: Error | null = null;

    while (attempts < this.maxRetries) {
      attempts++;
      try {
        logger.info('Attempting text extraction', { attempt: attempts });

        const messages = this.buildExtractionPrompt(text);
        
        const response = await this.openaiClient.chat.completions.create({
          model: this.model,
          messages,
          response_format: { type: 'json_object' },
          temperature: 0.1, // Low temperature for consistent extraction
        });

        const content = response.choices[0]?.message?.content;
        if (!content) {
          throw new ExternalServiceError('Empty response from LLM');
        }

        // Parse and validate JSON
        const specs = await this.validateJSONResponse(content);

        logger.info('Text extraction successful', { attempt: attempts });

        return {
          specs,
          rawResponse: JSON.parse(content),
          attempts,
        };
      } catch (error) {
        lastError = error as Error;
        logger.warn('Text extraction attempt failed', {
          attempt: attempts,
          error: lastError.message,
        });

        if (attempts >= this.maxRetries) {
          break;
        }

        // Wait before retry (exponential backoff)
        await this.delay(Math.pow(2, attempts) * 1000);
      }
    }

    logger.error('Text extraction failed after all retries', { attempts });
    throw new ExternalServiceError(
      `AI extraction failed after ${attempts} attempts: ${lastError?.message}`
    );
  }

  /**
   * Extract specifications from image using Vision API
   */
  async extractFromImage(imageData: ImageData): Promise<ExtractionResponse> {
    let attempts = 0;
    let lastError: Error | null = null;

    while (attempts < this.maxRetries) {
      attempts++;
      try {
        logger.info('Attempting image extraction', { attempt: attempts });

        const messages = this.buildVisionPrompt(imageData);

        const response = await this.openaiClient.chat.completions.create({
          model: this.model,
          messages,
          response_format: { type: 'json_object' },
          temperature: 0.1,
        });

        const content = response.choices[0]?.message?.content;
        if (!content) {
          throw new ExternalServiceError('Empty response from LLM');
        }

        // Parse and validate JSON
        const specs = await this.validateJSONResponse(content);

        logger.info('Image extraction successful', { attempt: attempts });

        return {
          specs,
          rawResponse: JSON.parse(content),
          attempts,
        };
      } catch (error) {
        lastError = error as Error;
        logger.warn('Image extraction attempt failed', {
          attempt: attempts,
          error: lastError.message,
        });

        if (attempts >= this.maxRetries) {
          break;
        }

        await this.delay(Math.pow(2, attempts) * 1000);
      }
    }

    logger.error('Image extraction failed after all retries', { attempts });
    throw new ExternalServiceError(
      `AI extraction failed after ${attempts} attempts: ${lastError?.message}`
    );
  }

  /**
   * Build extraction prompt for text input
   */
  private buildExtractionPrompt(text: string): OpenAI.Chat.ChatCompletionMessageParam[] {
    // Get current date/time information in local timezone
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const currentDate = `${year}-${month}-${day}`; // Local date YYYY-MM-DD
    const currentDateTime = now.toISOString();
    const dayOfWeek = now.toLocaleDateString('en-US', { weekday: 'long' });
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

    const systemPrompt = `You are a print specification extraction assistant.

CURRENT CONTEXT (Use this for date/time inferences):
- Current Date: ${currentDate} (${dayOfWeek})
- Current DateTime: ${currentDateTime}
- Timezone: ${timezone}
- Business Hours: Monday-Friday, 9 AM - 5 PM
- Standard Turnaround: 3-5 business days
- Rush Turnaround: 1-2 business days (at additional cost)

STRICT RULES:
1. Extract ONLY print specifications from the input
2. Normalize synonyms (e.g., "business cards" → "business_card")
3. Infer missing specs and provide confidence scores (0.0 to 1.0)
4. YOU ARE FORBIDDEN from calculating prices, costs, or any monetary values
5. YOU ARE FORBIDDEN from applying business rules or making workflow decisions
6. Output MUST be valid JSON matching the exact schema provided
7. When inferring delivery_date, ensure it's AFTER the current date (${currentDate})
8. If customer says "in 2 weeks" or "by Friday", calculate from current date (${currentDate})
9. If a past date is mentioned, set delivery_date to null with low confidence

SCHEMA:
{
  "product_type": string (e.g., "business_card", "flyer", "poster", "brochure"),
  "quantity": number | null,
  "size": string (e.g., "A4", "8.5x11", "3.5x2"),
  "paper_type": string (e.g., "glossy", "matte", "cardstock"),
  "color_mode": "full_color" | "black_white" | "spot_color",
  "finishing": string[] (e.g., ["lamination", "binding", "folding"]),
  "delivery_date": string (ISO date YYYY-MM-DD) | null,
  "artwork_resolution_dpi": number | null,
  "confidence": {
    "product_type": number (0.0-1.0),
    "quantity": number (0.0-1.0),
    "size": number (0.0-1.0),
    "paper_type": number (0.0-1.0),
    "color_mode": number (0.0-1.0),
    "finishing": number (0.0-1.0),
    "delivery_date": number (0.0-1.0)
  }
}

DELIVERY DATE EXAMPLES:
- "need them in 2 weeks" → calculate 14 days from ${currentDate}
- "by next Friday" → calculate next Friday from ${currentDate}
- "as soon as possible" → set to null (let business decide), confidence 0.0
- "need by tomorrow" → calculate tomorrow from ${currentDate}
- Past date or unclear → set to null with confidence 0.0

If a field is not mentioned, infer reasonable defaults and set confidence accordingly.
If you cannot infer a numeric field, set it to null with confidence 0.0.`;

    return [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `Extract print specifications from this input:\n\n${text}` },
    ];
  }

  /**
   * Build vision prompt for image input
   */
  private buildVisionPrompt(imageData: ImageData): OpenAI.Chat.ChatCompletionMessageParam[] {
    // Get current date/time information in local timezone
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const currentDate = `${year}-${month}-${day}`; // Local date YYYY-MM-DD
    const currentDateTime = now.toISOString();
    const dayOfWeek = now.toLocaleDateString('en-US', { weekday: 'long' });
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

    const systemPrompt = `You are a print specification extraction assistant analyzing print-related images.

CURRENT CONTEXT (Use this for date/time inferences):
- Current Date: ${currentDate} (${dayOfWeek})
- Current DateTime: ${currentDateTime}
- Timezone: ${timezone}
- Business Hours: Monday-Friday, 9 AM - 5 PM
- Standard Turnaround: 3-5 business days

STRICT RULES:
1. Extract ONLY print specifications from the image
2. Look for text, dimensions, quantities, and visual cues about paper quality
3. Infer missing specs and provide confidence scores (0.0 to 1.0)
4. YOU ARE FORBIDDEN from calculating prices or costs
5. YOU ARE FORBIDDEN from applying business rules
6. Output MUST be valid JSON matching the exact schema
7. When inferring delivery_date, ensure it's AFTER the current date (${currentDate})
8. If you see dates in the image, calculate relative to ${currentDate}

Use the same JSON schema as text extraction.
Analyze any visible text, artwork, dimensions, and quality indicators.`;

    return [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: 'Extract print specifications from this image:',
          },
          {
            type: 'image_url',
            image_url: {
              url: `data:${imageData.mimeType};base64,${imageData.base64}`,
            },
          },
        ],
      },
    ];
  }

  /**
   * Validate and parse LLM JSON response
   */
  private async validateJSONResponse(response: string): Promise<ExtractedSpecs> {
    try {
      const parsed = JSON.parse(response);

      // Validate against Zod schema
      const validated = ExtractedSpecsSchema.parse(parsed);

      // Additional validation: check for price-related fields (should never exist)
      const forbiddenFields = ['price', 'cost', 'total', 'amount', 'pricing'];
      const keys = Object.keys(parsed);
      const hasForbiddenField = keys.some(key =>
        forbiddenFields.some(forbidden => key.toLowerCase().includes(forbidden))
      );

      if (hasForbiddenField) {
        logger.error('LLM response contains forbidden pricing fields', { parsed });
        throw new ValidationError('LLM violated boundary: pricing information detected');
      }

      return validated;
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      logger.error('Failed to validate LLM response', { error, response });
      throw new ValidationError(`Invalid LLM response format: ${(error as Error).message}`);
    }
  }

  /**
   * Delay utility for retry logic
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

