# Database Schema - Entity Relationship Diagram

## Overview

The database is designed to support the complete order lifecycle with full audit trails. All timestamps are automatically managed, and relationships are clearly defined.

## Entity Relationship Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                           ORDERS                            │
├─────────────────────────────────────────────────────────────┤
│ PK  id                    UUID                              │
│     status                ENUM (intake, extracted, ...)     │
│     raw_input_type        ENUM (text, email, pdf, image)    │
│     raw_input_text        TEXT                              │
│     raw_file_url          VARCHAR                           │
│     raw_file_name         VARCHAR                           │
│     raw_mime_type         VARCHAR                           │
│     created_at            TIMESTAMP                         │
│     updated_at            TIMESTAMP                         │
└───────────┬─────────────────────────────────────────────────┘
            │
            │ 1:1
            │
    ┌───────┼────────┬──────────────┬─────────────────┬─────────────┐
    │       │        │              │                 │             │
    │       │        │              │                 │             │
    ▼       ▼        ▼              ▼                 ▼             ▼
┌───────┐ ┌──────┐ ┌────────┐  ┌──────────┐  ┌────────────┐  ┌────────┐
│EXTRACT│ │PRICING│ │VALIDAT.│  │WORKFLOW  │  │AUDIT_LOGS  │  │        │
│_SPECS │ │_BREAK.│ │_RESULTS│  │_STATES   │  │            │  │        │
└───────┘ └──────┘ └────────┘  └──────────┘  └────────────┘  └────────┘
  1:1       1:1       1:1          1:1            1:N
```

## Tables

### 1. orders

**Purpose**: Main order tracking table

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK | Unique order identifier |
| status | ENUM | NOT NULL | Order processing status |
| raw_input_type | ENUM | NOT NULL | Input method (text/email/pdf/image) |
| raw_input_text | TEXT | NULL | Extracted text from input |
| raw_file_url | VARCHAR | NULL | Path to uploaded file |
| raw_file_name | VARCHAR | NULL | Original filename |
| raw_mime_type | VARCHAR | NULL | File MIME type |
| created_at | TIMESTAMP | NOT NULL | Order creation time |
| updated_at | TIMESTAMP | NOT NULL | Last modification time |

**Status Values**:
- `intake` - Initial creation
- `extracted` - Specifications extracted
- `priced` - Pricing calculated
- `validated` - Validation complete
- `in_workflow` - n8n workflow triggered
- `approved` - Order approved
- `rejected` - Order rejected

**Input Type Values**:
- `text` - Plain text input
- `email` - Email content
- `pdf` - PDF upload
- `image` - Image upload (JPG/PNG)

### 2. extracted_specs

**Purpose**: Store AI-extracted specifications

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK | Unique spec identifier |
| order_id | UUID | FK → orders.id | Parent order |
| product_type | VARCHAR | NOT NULL | Product category |
| quantity | INTEGER | NULL | Number of units |
| size | VARCHAR | NOT NULL | Dimensions |
| paper_type | VARCHAR | NOT NULL | Paper specification |
| color_mode | ENUM | NOT NULL | Color configuration |
| finishing | JSONB | NOT NULL | Array of finishing options |
| delivery_date | DATE | NULL | Requested delivery |
| artwork_resolution_dpi | INTEGER | NULL | Artwork quality |
| confidence_scores | JSONB | NOT NULL | AI confidence per field |
| llm_raw_response | JSONB | NOT NULL | Full LLM response for audit |
| extraction_timestamp | TIMESTAMP | NOT NULL | When extracted |

**Color Mode Values**:
- `full_color` - Full CMYK printing
- `black_white` - Monochrome
- `spot_color` - Specific spot colors

**Example JSONB**:
```json
{
  "confidence_scores": {
    "product_type": 0.95,
    "quantity": 0.90,
    "size": 0.85,
    ...
  },
  "finishing": ["lamination", "binding"],
  "llm_raw_response": {...}
}
```

### 3. pricing_breakdowns

**Purpose**: Detailed pricing calculations

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK | Unique pricing identifier |
| order_id | UUID | FK → orders.id | Parent order |
| material_cost | DECIMAL(10,2) | NOT NULL | Raw material cost |
| print_method | ENUM | NOT NULL | Digital or offset |
| setup_cost | DECIMAL(10,2) | NOT NULL | One-time setup fee |
| finishing_cost | DECIMAL(10,2) | NOT NULL | Additional finishing |
| margin | DECIMAL(10,2) | NOT NULL | Profit margin |
| rush_multiplier | DECIMAL(5,2) | NOT NULL | Rush delivery multiplier |
| total_price | DECIMAL(10,2) | NOT NULL | Final quoted price |
| breakdown | JSONB | NOT NULL | Detailed calculation steps |
| calculated_at | TIMESTAMP | NOT NULL | Calculation time |

**Print Method Values**:
- `digital` - Digital printing (<500 quantity)
- `offset` - Offset printing (≥500 quantity)

**Example Breakdown JSONB**:
```json
{
  "basePrice": 150.00,
  "priceWithMargin": 225.00,
  "finalPrice": 337.50
}
```

### 4. validation_results

**Purpose**: Record validation outcomes and issues

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK | Unique validation identifier |
| order_id | UUID | FK → orders.id | Parent order |
| status | ENUM | NOT NULL | Validation outcome |
| issues | JSONB | NOT NULL | Array of validation issues |
| validated_at | TIMESTAMP | NOT NULL | Validation time |

**Status Values**:
- `auto_approve` - No issues, auto-approved
- `needs_review` - Requires human review
- `rejected` - Critical issues, cannot proceed

**Example Issues JSONB**:
```json
[
  {
    "type": "low_resolution",
    "field": "artwork_resolution_dpi",
    "message": "Artwork resolution 150 DPI is below minimum 300 DPI",
    "severity": "high",
    "suggestedAction": "Request higher resolution artwork"
  }
]
```

### 5. workflow_states

**Purpose**: Track n8n workflow execution

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK | Unique state identifier |
| order_id | UUID | FK → orders.id | Parent order |
| workflow_type | VARCHAR | NOT NULL | Which workflow triggered |
| n8n_execution_id | VARCHAR | NULL | n8n execution ID |
| current_step | VARCHAR | NOT NULL | Current workflow step |
| state_data | JSONB | NOT NULL | Workflow-specific data |
| updated_at | TIMESTAMP | NOT NULL | Last update time |

**Workflow Type Values**:
- `auto-approve` - Standard approval flow
- `needs-review` - CSR review required
- `rejected` - Rejection notification
- `high-value-escalation` - Manager approval

**Example State Data JSONB**:
```json
{
  "quoteSentAt": "2024-01-06T10:00:00Z",
  "remindersSent": 1,
  "waitingForResponse": true
}
```

### 6. audit_logs

**Purpose**: Complete event history

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PK | Unique log identifier |
| order_id | UUID | FK → orders.id | Parent order |
| event_type | VARCHAR | NOT NULL | Event classification |
| actor | VARCHAR | NOT NULL | Who performed action |
| payload | JSONB | NOT NULL | Event-specific data |
| timestamp | TIMESTAMP | NOT NULL | When event occurred |

**Event Types**:
- `order_created` - Initial order creation
- `specs_extracted` - AI extraction completed
- `pricing_calculated` - Price computed
- `order_validated` - Validation performed
- `workflow_triggered` - n8n workflow started
- `order_approved` - Order approved
- `order_rejected` - Order rejected
- `quote_sent` - Quote email sent
- `customer_response` - Customer action recorded

**Example Payload JSONB**:
```json
{
  "inputType": "pdf",
  "fileName": "order-123.pdf",
  "fileSize": 1024000
}
```

## Relationships

### One-to-One Relationships

```sql
-- Order → Extracted Specs
ALTER TABLE extracted_specs
  ADD CONSTRAINT fk_order
  FOREIGN KEY (order_id) 
  REFERENCES orders(id)
  ON DELETE CASCADE;

-- Order → Pricing Breakdown
ALTER TABLE pricing_breakdowns
  ADD CONSTRAINT fk_order
  FOREIGN KEY (order_id)
  REFERENCES orders(id)
  ON DELETE CASCADE;

-- Order → Validation Result
ALTER TABLE validation_results
  ADD CONSTRAINT fk_order
  FOREIGN KEY (order_id)
  REFERENCES orders(id)
  ON DELETE CASCADE;

-- Order → Workflow State
ALTER TABLE workflow_states
  ADD CONSTRAINT fk_order
  FOREIGN KEY (order_id)
  REFERENCES orders(id)
  ON DELETE CASCADE;
```

### One-to-Many Relationship

```sql
-- Order → Audit Logs
ALTER TABLE audit_logs
  ADD CONSTRAINT fk_order
  FOREIGN KEY (order_id)
  REFERENCES orders(id)
  ON DELETE CASCADE;
```

## Indexes

```sql
-- Primary Keys (automatic unique indexes)
-- orders.id
-- extracted_specs.id
-- pricing_breakdowns.id
-- validation_results.id
-- workflow_states.id
-- audit_logs.id

-- Foreign Keys
CREATE INDEX idx_extracted_specs_order_id ON extracted_specs(order_id);
CREATE INDEX idx_pricing_breakdowns_order_id ON pricing_breakdowns(order_id);
CREATE INDEX idx_validation_results_order_id ON validation_results(order_id);
CREATE INDEX idx_workflow_states_order_id ON workflow_states(order_id);
CREATE INDEX idx_audit_logs_order_id ON audit_logs(order_id);

-- Query Optimization
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX idx_audit_logs_timestamp ON audit_logs(timestamp DESC);
CREATE INDEX idx_workflow_states_n8n_execution_id ON workflow_states(n8n_execution_id);
```

## JSONB Indexes (PostgreSQL Specific)

```sql
-- For querying within JSONB fields
CREATE INDEX idx_confidence_scores ON extracted_specs USING GIN (confidence_scores);
CREATE INDEX idx_validation_issues ON validation_results USING GIN (issues);
CREATE INDEX idx_audit_log_payload ON audit_logs USING GIN (payload);
```

## Sample Queries

### Get Complete Order with All Relations

```sql
SELECT 
  o.*,
  es.*,
  pb.*,
  vr.*,
  ws.*
FROM orders o
LEFT JOIN extracted_specs es ON o.id = es.order_id
LEFT JOIN pricing_breakdowns pb ON o.id = pb.order_id
LEFT JOIN validation_results vr ON o.id = vr.order_id
LEFT JOIN workflow_states ws ON o.id = ws.order_id
WHERE o.id = '...';
```

### Get Order Timeline

```sql
SELECT 
  event_type,
  actor,
  payload,
  timestamp
FROM audit_logs
WHERE order_id = '...'
ORDER BY timestamp DESC;
```

### Get Orders Needing Review

```sql
SELECT 
  o.id,
  o.created_at,
  vr.issues
FROM orders o
JOIN validation_results vr ON o.id = vr.order_id
WHERE vr.status = 'needs_review'
AND o.status = 'validated'
ORDER BY o.created_at ASC;
```

### Get High-Value Orders in Workflow

```sql
SELECT 
  o.id,
  pb.total_price,
  ws.workflow_type,
  ws.current_step
FROM orders o
JOIN pricing_breakdowns pb ON o.id = pb.order_id
JOIN workflow_states ws ON o.id = ws.order_id
WHERE pb.total_price > 5000
AND o.status = 'in_workflow';
```

## Data Retention

### Recommendations:
- **Active Orders**: Keep indefinitely
- **Approved Orders**: Archive after 2 years
- **Rejected Orders**: Archive after 6 months
- **Audit Logs**: Keep 7 years (compliance)

### Archive Strategy:
```sql
-- Move old orders to archive table
CREATE TABLE orders_archive (LIKE orders INCLUDING ALL);
CREATE TABLE extracted_specs_archive (LIKE extracted_specs INCLUDING ALL);
-- ... etc

-- Archive orders older than 2 years
INSERT INTO orders_archive SELECT * FROM orders WHERE created_at < NOW() - INTERVAL '2 years';
DELETE FROM orders WHERE created_at < NOW() - INTERVAL '2 years';
```

## Backup Strategy

1. **Daily Full Backup**: All tables
2. **Hourly Incremental**: Transaction logs
3. **Point-in-time Recovery**: Enabled
4. **Replication**: Read replicas for analytics

## Schema Versioning

Using TypeORM migrations:

```bash
# Generate migration
npm run migration:generate -- src/database/migrations/InitialSchema

# Run migrations
npm run migration:run

# Revert migration
npm run migration:revert
```

## Conclusion

This schema design supports:
- ✅ Complete order lifecycle tracking
- ✅ Full audit trail
- ✅ Efficient queries
- ✅ JSONB flexibility
- ✅ Referential integrity
- ✅ Scalable architecture

