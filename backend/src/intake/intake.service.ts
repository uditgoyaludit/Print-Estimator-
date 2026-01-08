import fs from 'fs/promises';
import path from 'path';
import pdfParse from 'pdf-parse';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config';
import { logger } from '../utils/logger';
import { ValidationError } from '../utils/errors';
import { InputType } from '../schema/order.schema';

export interface OrderInput {
  type: InputType;
  content?: string;
  file?: Express.Multer.File;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
}

export interface RawOrder {
  id: string;
  type: InputType;
  text?: string;
  fileUrl?: string;
  fileName?: string;
  mimeType?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
}

export interface ImageData {
  base64: string;
  mimeType: string;
  fileName: string;
}

export class IntakeService {
  private uploadDir: string;

  constructor() {
    this.uploadDir = config.upload.uploadDir;
    this.ensureUploadDir();
  }

  private async ensureUploadDir(): Promise<void> {
    try {
      await fs.mkdir(this.uploadDir, { recursive: true });
    } catch (error) {
      logger.error('Failed to create upload directory', { error });
    }
  }

  /**
   * Main entry point for processing order inputs
   */
  async processOrder(input: OrderInput): Promise<RawOrder> {
    logger.info('Processing order intake', { type: input.type });

    const orderId = uuidv4();

    switch (input.type) {
      case 'text':
      case 'email':
        return this.processTextInput(orderId, input);

      case 'pdf':
        return this.processPDFInput(orderId, input);

      case 'image':
        return this.processImageInput(orderId, input);

      default:
        throw new ValidationError(`Unsupported input type: ${input.type}`);
    }
  }

  /**
   * Process plain text or email input
   */
  private async processTextInput(orderId: string, input: OrderInput): Promise<RawOrder> {
    if (!input.content) {
      throw new ValidationError('Text content is required');
    }

    return {
      id: orderId,
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      customerPhone: input.customerPhone,
      type: input.type,
      text: input.content,
    };
  }

  /**
   * Process PDF input - extract text for AI processing
   */
  private async processPDFInput(orderId: string, input: OrderInput): Promise<RawOrder> {
    if (!input.file) {
      throw new ValidationError('PDF file is required');
    }

    // Validate file type
    if (!input.file.mimetype.includes('pdf')) {
      throw new ValidationError('Invalid file type. Expected PDF.');
    }

    // Save file
    const fileUrl = await this.saveFile(orderId, input.file);

    // Extract text from PDF
    const text = await this.extractPDFText(input.file.buffer);

    logger.info('PDF processed', { orderId, textLength: text.length });

    return {
      id: orderId,
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      customerPhone: input.customerPhone,
      type: input.type,
      text,
      fileUrl,
      fileName: input.file.originalname,
      mimeType: input.file.mimetype,
    };
  }

  /**
   * Process image input - store for vision API
   */
  private async processImageInput(orderId: string, input: OrderInput): Promise<RawOrder> {
    if (!input.file) {
      throw new ValidationError('Image file is required');
    }

    // Validate image type
    const validImageTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    if (!validImageTypes.includes(input.file.mimetype)) {
      throw new ValidationError('Invalid image type. Expected JPG or PNG.');
    }

    // Save file
    const fileUrl = await this.saveFile(orderId, input.file);

    logger.info('Image processed', { orderId, fileName: input.file.originalname });

    // Note: For images, we don't extract text here
    // The image will be passed directly to OpenAI Vision API
    return {
      id: orderId,
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      customerPhone: input.customerPhone,
      type: input.type,
      fileUrl,
      fileName: input.file.originalname,
      mimeType: input.file.mimetype,
    };
  }

  /**
   * Extract text from PDF buffer
   */
  async extractPDFText(buffer: Buffer): Promise<string> {
    try {
      const data = await pdfParse(buffer);
      return data.text.trim();
    } catch (error) {
      logger.error('Failed to extract PDF text', { error });
      throw new ValidationError('Failed to parse PDF. File may be corrupted or password-protected.');
    }
  }

  /**
   * Prepare image for OpenAI Vision API
   */
  async processImageForVision(filePath: string): Promise<ImageData> {
    try {
      const buffer = await fs.readFile(filePath);
      const base64 = buffer.toString('base64');
      const fileName = path.basename(filePath);
      const ext = path.extname(fileName).toLowerCase();
      
      const mimeType = ext === '.png' ? 'image/png' : 'image/jpeg';

      return {
        base64,
        mimeType,
        fileName,
      };
    } catch (error) {
      logger.error('Failed to process image for vision', { error, filePath });
      throw new ValidationError('Failed to process image file');
    }
  }

  /**
   * Save uploaded file to disk
   */
  private async saveFile(orderId: string, file: Express.Multer.File): Promise<string> {
    const ext = path.extname(file.originalname);
    const fileName = `${orderId}${ext}`;
    const filePath = path.join(this.uploadDir, fileName);

    try {
      await fs.writeFile(filePath, file.buffer);
      logger.info('File saved', { filePath });
      return filePath;
    } catch (error) {
      logger.error('Failed to save file', { error });
      throw new ValidationError('Failed to save uploaded file');
    }
  }

  /**
   * Store raw input data (called by order service)
   */
  async storeRawInput(data: RawOrder): Promise<void> {
    logger.info('Raw input stored', { orderId: data.id, type: data.type });
    // This is handled by the OrderRepository in the database layer
    // This method exists for potential future enhancements (e.g., S3 storage)
  }
}

