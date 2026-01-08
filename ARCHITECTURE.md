# System Architecture

## Overview

The AI Print Estimator is designed with strict separation of concerns across 8 distinct layers. Each layer has explicit responsibilities and boundaries that are enforced through code structure, validation, and testing.

## Architectural Principles

1. **Explicit Layer Separation** - No leaky abstractions between layers
2. **AI Boundaries** - LLMs only for extraction, never business logic
3. **Deterministic Core** - All pricing and validation is rule-based
4. **Auditability** - Every decision is logged and traceable
5. **Testability** - Core engines have >80% test coverage

## System Layers

### Layer 1: Order Intake

**Purpose**: Convert all input types into extractable text/images

**Responsibilities**:
- Accept text, email, PDF uploads, image uploads
- Extract text from PDFs using `pdf-parse`
- Store images for vision API processing
- Store raw input in database

**Technologies**:
- Multer for file uploads
- pdf-parse for PDF text extraction
- File system storage

**Key Files**:
- `backend/src/intake/intake.service.ts`

**NO Business Logic** - Pure input handling

### Layer 2: AI Extraction

**Purpose**: Extract structured specifications using LLMs

**Strict Boundaries**:

✅ **ALLOWED**:
- Extract product type, quantity, size, etc.
- Normalize synonyms ("biz cards" → "business_card")
- Infer missing specs with confidence scores

❌ **FORBIDDEN**:
- Calculate prices or costs
- Apply margin rules
- Make workflow decisions
- Determine feasibility

**Implementation**:
```typescript
// System prompt explicitly forbids pricing
const systemPrompt = `
STRICT RULES:
1. Extract ONLY print specifications
2. YOU ARE FORBIDDEN from calculating prices
3. YOU ARE FORBIDDEN from applying business rules
`;

// Response validation rejects pricing fields
if (hasForbiddenField) {
  throw new ValidationError('LLM violated boundary');
}
```

**Technologies**:
- OpenAI GPT-4o (custom endpoint support)
- Structured JSON output with `response_format`
- Zod schema validation

**Retry Logic**:
- Max 3 attempts
- Exponential backoff
- Log all raw responses

**Key Files**:
- `backend/src/ai/extraction.service.ts`

### Layer 3: Normalized Schema

**Purpose**: Single source of truth for order structure

**Schema Definition** (Zod):
```typescript
const ExtractedSpecsSchema = z.object({
  product_type: z.string(),
  quantity: z.number().nullable(),
  size: z.string(),
  paper_type: z.string(),
  color_mode: z.enum(['full_color', 'black_white', 'spot_color']),
  finishing: z.array(z.string()),
  delivery_date: z.string().nullable(),
  artwork_resolution_dpi: z.number().nullable(),
  confidence: ConfidenceScoresSchema,
});
```

**Used Everywhere**:
- API request/response validation
- Database entity mapping
- TypeScript type definitions
- LLM output validation

**Key Files**:
- `backend/src/schema/order.schema.ts`

### Layer 4: Pricing Engine (DETERMINISTIC)

**Purpose**: Calculate prices using pure business logic

**Zero AI Usage** - 100% deterministic

**Pricing Components**:
1. Material Cost = `base_cost × size_multiplier × color_multiplier × quantity`
2. Print Method = `quantity < 500 ? 'digital' : 'offset'`
3. Setup Cost = `method === 'digital' ? $25 : $150`
4. Finishing Cost = `sum(finishing_options × quantity)`
5. Margin = `basePrice × margin_percentage(quantity_tier)`
6. Rush Multiplier = `delivery_days < 2 ? 2.0 : delivery_days < 5 ? 1.5 : 1.0`

**Configuration**:
- All rules in `pricing.config.ts`
- No hardcoded values
- Easy to modify without code changes

**Testing**:
- 100% unit test coverage
- All edge cases tested
- Mock configurations for testing

**Key Files**:
- `backend/src/pricing/pricing.engine.ts`
- `backend/src/pricing/pricing.config.ts`
- `backend/tests/pricing.engine.test.ts`

### Layer 5: Validation Engine

**Purpose**: Validate orders against business rules

**Validation Rules**:
- Missing critical specs (quantity, size, paper type)
- Invalid sizes (not in approved list)
- Low resolution artwork (<300 DPI)
- Infeasible turnaround (<1 day)
- Low confidence scores (<threshold)

**Validation Status**:
- `auto_approve` - No issues, proceed automatically
- `needs_review` - Issues require human review
- `rejected` - Critical issues, cannot proceed

**Severity Levels**:
- `high` - Requires immediate attention
- `medium` - Should be reviewed
- `low` - Minor issue, can proceed

**Key Files**:
- `backend/src/validation/validation.engine.ts`
- `backend/src/validation/validation.config.ts`

### Layer 6: Workflow Orchestration (n8n)

**Purpose**: Human-in-the-loop decision workflows

**Why n8n**:
- Visual workflow editor
- Webhook triggers
- Wait/resume for human input
- Email integration
- Flexible branching logic

**Workflow Types**:

1. **Auto-Approve**:
```
Trigger → Send Quote → Wait 24h → Check Response →
  → Approved → MIS Handoff
  → Rejected → Archive
```

2. **Needs Review**:
```
Trigger → Notify CSR → Wait 48h → Check Decision →
  → Approved → Continue
  → Adjust → Recalculate → Continue
  → Rejected → Notify Customer
```

3. **Rejected**:
```
Trigger → Send Rejection Email → Log → Archive
```

4. **High-Value Escalation**:
```
Trigger → Check Price → 
  → >$5000 → Manager Approval → Continue
  → <$5000 → Normal Flow
```

**Implementation**:
- Webhooks for triggering
- HTTP callbacks for status updates
- Execution ID tracking

**Key Files**:
- `backend/src/workflows/n8n.client.ts`
- `n8n-workflows/*.json`

### Layer 7: REST API

**Purpose**: Expose functionality via HTTP

**Endpoints**:
- `POST /orders/intake` - Create order
- `POST /orders/estimate` - Complete pipeline
- `GET /orders/:id` - Get order details
- `POST /orders/:id/approve` - Approve order

**Middleware**:
- Request validation (Zod)
- Error handling (typed errors)
- Rate limiting (100 req/15min)
- CORS (configurable)
- Logging (Winston)

**Response Format**:
```typescript
// Success
{ success: true, data: {...} }

// Error
{ success: false, error: "message", details: [...] }
```

**Key Files**:
- `backend/src/api/routes/orders.routes.ts`
- `backend/src/api/middleware/*.ts`

### Layer 8: Database (PostgreSQL)

**Purpose**: Persistent storage with full audit trail

**Tables**:
- `orders` - Main order table
- `extracted_specs` - AI-extracted specifications
- `pricing_breakdowns` - Detailed pricing
- `validation_results` - Validation issues
- `workflow_states` - n8n execution state
- `audit_logs` - Full event history

**Entity Relationships**:
```
Order (1) → (1) ExtractedSpec
Order (1) → (1) PricingBreakdown
Order (1) → (1) ValidationResult
Order (1) → (1) WorkflowState
Order (1) → (N) AuditLog
```

**TypeORM Features**:
- Migrations for schema versioning
- Repositories for data access
- JSONB for flexible data
- Timestamps for audit trail

**Key Files**:
- `backend/src/database/entities/*.ts`
- `backend/src/database/repositories/*.ts`

## Data Flow

### Complete Order Processing

```
1. User submits order (text/PDF/image)
   ↓
2. Intake Layer processes input
   → Extracts text from PDF
   → Stores image for vision API
   → Saves to database (status: 'intake')
   ↓
3. AI Extraction Layer
   → Calls OpenAI with structured prompt
   → Validates JSON response
   → Saves extracted specs (status: 'extracted')
   ↓
4. Pricing Engine
   → Calculates material, setup, finishing costs
   → Applies margin based on quantity
   → Applies rush multiplier
   → Saves pricing breakdown (status: 'priced')
   ↓
5. Validation Engine
   → Checks all specs against rules
   → Flags missing/invalid fields
   → Determines status (auto_approve/needs_review/rejected)
   → Saves validation result (status: 'validated')
   ↓
6. Workflow Orchestration
   → Triggers appropriate n8n workflow
   → Sends emails to customer/CSR
   → Waits for human decision
   → Updates order status (status: 'in_workflow')
   ↓
7. Final Status
   → Approved: Send to MIS (status: 'approved')
   → Rejected: Notify customer (status: 'rejected')
```

## Technology Stack

### Backend
- **Runtime**: Node.js 20+
- **Language**: TypeScript 5+
- **Framework**: Express.js
- **Database**: PostgreSQL 16
- **ORM**: TypeORM
- **Validation**: Zod
- **Testing**: Jest + Supertest
- **Logging**: Winston
- **AI**: OpenAI GPT-4o

### Frontend
- **Framework**: React 18
- **Language**: TypeScript
- **Build**: Vite
- **Styling**: TailwindCSS
- **State**: React Query
- **Forms**: React Hook Form
- **Routing**: React Router

### Infrastructure
- **Orchestration**: n8n
- **Containerization**: Docker + Docker Compose
- **Reverse Proxy**: Nginx (frontend)

## Deployment Architecture

```
                    ┌─────────────┐
                    │   Internet  │
                    └──────┬──────┘
                           │
                    ┌──────▼──────┐
                    │   Frontend  │
                    │   (nginx)   │
                    │   :5173     │
                    └──────┬──────┘
                           │
                    ┌──────▼──────┐
                    │   Backend   │
                    │  (Express)  │
                    │   :3000     │
                    └──┬───┬───┬──┘
                       │   │   │
        ┌──────────────┘   │   └────────────┐
        │                  │                │
   ┌────▼────┐      ┌─────▼─────┐    ┌────▼────┐
   │PostgreSQL│      │    n8n    │    │  Logs   │
   │  :5432   │      │   :5678   │    │ Volume  │
   └──────────┘      └───────────┘    └─────────┘
```

## Security Considerations

### API Security
- Rate limiting (prevent abuse)
- Input validation (Zod schemas)
- Error sanitization (no stack traces in production)
- CORS configuration (restrict origins)

### Data Security
- Environment variables (no secrets in code)
- PostgreSQL credentials (encrypted)
- File upload validation (size, type limits)

### Production Recommendations
- Add authentication (JWT)
- Add authorization (role-based)
- Use HTTPS (TLS certificates)
- Use secrets manager (AWS Secrets Manager, Vault)
- Enable database encryption
- Add API key management

## Scalability

### Current Limitations
- Single backend instance
- No caching layer
- File storage on local disk
- Single database instance

### Scaling Recommendations
1. **Horizontal Scaling**
   - Load balancer (nginx/HAProxy)
   - Multiple backend instances
   - Session management (Redis)

2. **Database Scaling**
   - Read replicas for queries
   - Connection pooling
   - Database migrations strategy

3. **File Storage**
   - Move to S3/Cloud Storage
   - CDN for frontend assets

4. **Caching**
   - Redis for API responses
   - Cache pricing configurations

5. **Monitoring**
   - Application metrics (Prometheus)
   - Log aggregation (ELK stack)
   - Error tracking (Sentry)

## Testing Strategy

### Unit Tests
- Pricing engine (all rules)
- Validation engine (all rules)
- Utility functions

### Integration Tests
- API endpoints
- Database operations
- n8n webhooks

### Coverage Target
- Core engines: >80%
- API routes: >70%
- Overall: >70%

## Observability

### Logging
- Winston structured logging
- Log levels: error, warn, info, debug
- Log rotation (daily)
- Separate error logs

### Metrics
- Order processing time
- AI extraction latency
- Pricing calculation time
- API response times

### Audit Trail
- All order events logged
- User actions tracked
- Workflow decisions recorded
- Timestamps on everything

## Tradeoffs & Limitations

### Tradeoffs
1. **n8n vs Custom Workflows**
   - ✅ Visual editing, easier for non-developers
   - ❌ Less flexible than code
   
2. **TypeORM vs Prisma**
   - ✅ More mature, better migrations
   - ❌ More verbose

3. **Monorepo vs Separate Repos**
   - ✅ Easier development, shared types
   - ❌ Harder to scale teams

### Known Limitations
1. No authentication/authorization
2. No payment processing
3. No real MIS integration
4. Mock email sending (n8n)
5. Local file storage
6. Single-tenant only

### Production Gaps
- Add authentication system
- Implement role-based access control
- Add payment gateway integration
- Real email service (SendGrid, AWS SES)
- Cloud file storage (S3, GCS)
- Multi-tenancy support
- Advanced monitoring/alerting

## Conclusion

This architecture demonstrates production-ready patterns while maintaining clarity and maintainability. The strict separation of concerns ensures that each component can be tested, modified, and scaled independently.

The most critical design decision is the **AI boundary enforcement** - by strictly limiting what the LLM can do and validating its outputs, we ensure predictable, auditable, and testable behavior across the system.

