-- PostgreSQL Database Initialization Script
-- This script is automatically executed when the database is first created

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create ENUM types
CREATE TYPE order_status AS ENUM ('intake', 'processing', 'validated', 'in_workflow', 'approved', 'rejected', 'completed');
CREATE TYPE input_type AS ENUM ('text', 'email', 'pdf', 'image');
CREATE TYPE validation_status AS ENUM ('auto_approve', 'needs_review', 'rejected');
CREATE TYPE color_mode AS ENUM ('black_and_white', 'full_color', 'spot_color');

-- ============================================
-- ORDERS TABLE (Main table)
-- ============================================
CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    status order_status NOT NULL DEFAULT 'intake',
    "rawInputType" input_type NOT NULL,
    "rawInputText" TEXT,
    "rawFileUrl" VARCHAR(500),
    "rawFileName" VARCHAR(255),
    "rawMimeType" VARCHAR(100),
    "customerName" VARCHAR(255),
    "customerEmail" VARCHAR(255),
    "customerPhone" VARCHAR(50),
    "workflowResumeUrl" TEXT,
    "updateToken" VARCHAR(255),
    "updateTokenExpiresAt" TIMESTAMP,
    "missingFields" JSONB,
    "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
    "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ============================================
-- EXTRACTED_SPECS TABLE
-- ============================================
CREATE TABLE extracted_specs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "orderId" UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    "productType" VARCHAR(100) NOT NULL,
    quantity INTEGER,
    size VARCHAR(50),
    "paperType" VARCHAR(50),
    "colorMode" color_mode,
    finishing TEXT[],
    "deliveryDate" DATE,
    "artworkResolutionDpi" INTEGER,
    "confidenceScores" JSONB,
    "llmRawResponse" JSONB,
    "extractionTimestamp" TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE("orderId")
);

-- ============================================
-- PRICING_BREAKDOWNS TABLE
-- ============================================
CREATE TABLE pricing_breakdowns (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "orderId" UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    "materialCost" DECIMAL(10,2) NOT NULL,
    "printMethod" VARCHAR(50) NOT NULL,
    "setupCost" DECIMAL(10,2) NOT NULL,
    "finishingCost" DECIMAL(10,2) NOT NULL,
    margin DECIMAL(10,2) NOT NULL,
    "rushMultiplier" DECIMAL(5,2) DEFAULT 1.0,
    "totalPrice" DECIMAL(10,2) NOT NULL,
    breakdown JSONB,
    "calculatedAt" TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE("orderId")
);

-- ============================================
-- VALIDATION_RESULTS TABLE
-- ============================================
CREATE TABLE validation_results (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "orderId" UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    status validation_status NOT NULL,
    issues JSONB,
    "validatedAt" TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE("orderId")
);

-- ============================================
-- WORKFLOW_STATES TABLE
-- ============================================
CREATE TABLE workflow_states (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "orderId" UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    "workflowType" VARCHAR(100) NOT NULL,
    "n8nExecutionId" VARCHAR(255),
    "currentStep" VARCHAR(100),
    "stateData" JSONB,
    "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
    "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE("orderId")
);

-- ============================================
-- AUDIT_LOGS TABLE
-- ============================================
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "orderId" UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    "eventType" VARCHAR(100) NOT NULL,
    actor VARCHAR(100) NOT NULL,
    payload JSONB,
    timestamp TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ============================================
-- CREATE INDEXES for better query performance
-- ============================================
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_customer_email ON orders("customerEmail");
CREATE INDEX idx_orders_created_at ON orders("createdAt");
CREATE INDEX idx_audit_logs_order_id ON audit_logs("orderId");
CREATE INDEX idx_audit_logs_timestamp ON audit_logs(timestamp);

-- ============================================
-- CREATE TRIGGER for updated_at auto-update
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW."updatedAt" = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_orders_updated_at BEFORE UPDATE ON orders
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_workflow_states_updated_at BEFORE UPDATE ON workflow_states
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- Initial setup complete
-- ============================================
COMMENT ON DATABASE print_estimator IS 'AI Print Estimator Database - Tables auto-created by init.sql';

