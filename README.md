# AI Print Estimator & Order Intake Engine

A production-ready AI system for automating print order intake, specification extraction, pricing, validation, and workflow orchestration.

## 🎯 Overview

This system demonstrates enterprise-grade AI integration with strict separation of concerns:
- **AI ONLY for extraction & reasoning** (never pricing or business logic)
- **Deterministic pricing engine** (fully testable, no AI)
- **Rule-based validation** (explicit, auditable)
- **n8n workflow orchestration** (human-in-the-loop)
- **Full Docker deployment** (one-command startup)

Reference behavior: [Gelato AI Print Estimator](https://www.gelato.com/)

## 🏗️ Architecture

```
Client → Order Intake → AI Extraction → Normalized Schema → Pricing Engine → Validation → n8n Workflows → MIS/ERP
```

**Key Design Principles:**
- Strict layer separation (no leaky abstractions)
- AI boundaries enforced (validated with tests)
- Deterministic business logic
- Full auditability
- Production-ready code quality

## 🚀 Quick Start

### Prerequisites
- Docker & Docker Compose
- Node.js 20+ (for local development)
- PostgreSQL 16 (via Docker)
- OpenAI API key

### One-Command Deployment

1. Clone the repository:
```bash
git clone <repository-url>
cd printf
```

2. Create `.env` file:
```bash
cp env.example .env
# Edit .env and add your OPENAI_API_KEY
```

3. Start everything with Docker Compose:
```bash
docker-compose up
```

That's it! The system will start:
- **Backend API**: http://localhost:3000
- **Frontend UI**: http://localhost:5173
- **n8n Workflows**: http://localhost:5678
- **PostgreSQL**: localhost:5432

### Accessing Services

- **API Documentation**: http://localhost:3000/api-docs
- **Health Check**: http://localhost:3000/api/v1/health
- **Frontend UI**: http://localhost:5173
- **n8n Dashboard**: http://localhost:5678 (login with your email account)

## 📁 Project Structure

```
printf/
├── backend/                 # Node.js/TypeScript API
│   ├── src/
│   │   ├── intake/         # Layer 1: Order intake
│   │   ├── ai/             # Layer 2: AI extraction
│   │   ├── schema/         # Layer 3: Normalized schema
│   │   ├── pricing/        # Layer 4: Pricing engine
│   │   ├── validation/     # Layer 5: Validation engine
│   │   ├── workflows/      # Layer 6: n8n integration
│   │   ├── api/            # Layer 7: REST API
│   │   ├── database/       # Layer 8: TypeORM entities
│   │   └── server.ts
│   ├── tests/              # Unit & integration tests
│   └── Dockerfile
├── frontend/               # React 18 + TypeScript UI
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   └── App.tsx
│   └── Dockerfile
├── n8n-workflows/          # Exported n8n workflows
│   ├── auto-approve.json
│   ├── needs-review.json
│   ├── rejected.json
│   └── high-value-escalation.json
├── docs/                   # Documentation
├── docker-compose.yml
└── README.md
```

## 🔧 Development Setup

### Backend Development

```bash
cd backend
npm install
npm run dev          # Start development server
npm test             # Run tests
npm run test:watch   # Watch mode
```

### Frontend Development

```bash
cd frontend
npm install
npm run dev          # Start Vite dev server
```

### Database Migrations

```bash
cd backend
npm run migration:generate -- src/database/migrations/InitialSchema
npm run migration:run
```

## 📊 API Endpoints

### Order Management

- `POST /api/v1/orders/intake` - Create order from text/email/PDF/image
- `POST /api/v1/orders/estimate` - Complete estimate (all steps)
- `GET /api/v1/orders/:id` - Get order details
- `GET /api/v1/orders` - List all orders
- `POST /api/v1/orders/:id/approve` - Approve order
- `POST /api/v1/orders/:id/reject` - Reject order

### Workflow Steps

- `POST /api/v1/orders/:id/extract` - Extract specifications
- `POST /api/v1/orders/:id/price` - Calculate pricing
- `POST /api/v1/orders/:id/validate` - Validate order

### System

- `GET /api/v1/health` - Health check

See [API Documentation](docs/api-documentation.md) for full details.

## 🧪 Testing

```bash
cd backend
npm test                    # Run all tests
npm test -- pricing         # Test pricing engine
npm test -- validation      # Test validation engine
npm test -- --coverage      # Coverage report
```

**Test Coverage Target**: >80% for core engines

Tests included:
- ✅ Pricing engine (deterministic logic)
- ✅ Validation engine (rule-based)
- ✅ API contracts (request/response format)

## 🔄 n8n Workflows

Four workflows handle different order scenarios:

1. **Auto-Approve** - Send quote → Wait for customer → MIS handoff
2. **Needs Review** - CSR approval → Adjustment or Continue
3. **Rejected** - Notify customer → Archive
4. **High-Value Escalation** - Manager approval for orders >$5000

### Setting up n8n:

1. **First Time Setup**:
   - Open http://localhost:5678
   - Sign in with your email account
   - Complete the initial setup wizard

2. **Configure Email Credentials** (for sending quotes):
   - Go to Credentials → New
   - Choose your email provider (Gmail, Outlook, etc.)
   - Follow the OAuth flow to authorize

3. **Import Workflows**:
   - Go to Workflows → Import from File
   - Import each workflow from `n8n-workflows/*.json`
   - Update email addresses in workflow nodes
   - Activate workflows

## 🎨 Frontend Features

- **Order Intake Form** - Multi-input type support (text, email, PDF, image)
- **Drag-and-drop Upload** - Easy file handling
- **Real-time Status** - Auto-refresh order status
- **Pricing Breakdown** - Detailed cost display
- **Validation Issues** - Clear issue reporting
- **Order History** - Searchable, sortable table

## 🔐 Environment Variables

```bash
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/print_estimator

# OpenAI
OPENAI_API_KEY=your_api_key
OPENAI_BASE_URL=https://api.openai.com/v1

# n8n
N8N_BASIC_AUTH_ACTIVE=false
# Docker: backend container accesses n8n via host.docker.internal
N8N_WEBHOOK_URL=http://host.docker.internal:5678

# Application
NODE_ENV=production
API_PORT=3000
```

**Important Notes:**
- **Docker Networking**: Backend service accesses n8n using `host.docker.internal:5678`
- **Browser Access**: Access services via localhost:
  - Frontend: `http://localhost:5173`
  - Backend API: `http://localhost:3000`
  - n8n: `http://localhost:5678`
- **n8n Authentication**: First-time login with email (configured in n8n UI)

## 🚦 AI Boundaries (STRICTLY ENFORCED)

### ✅ AI IS ALLOWED TO:
- Extract specifications from text/images
- Normalize synonyms (e.g., "business cards" → "business_card")
- Infer missing specs WITH confidence scores

### ❌ AI IS FORBIDDEN FROM:
- Calculate prices or costs
- Apply business rules
- Make workflow decisions

**Enforcement:**
- Zod schema validation rejects non-compliant responses
- Tests verify no pricing fields in LLM outputs
- Retry logic (max 3 attempts) for malformed responses

## 📈 System Flow

```mermaid
sequenceDiagram
    participant User
    participant API
    participant AI
    participant Pricing
    participant Validation
    participant n8n
    
    User->>API: Submit Order
    API->>AI: Extract Specs
    AI-->>API: Structured JSON
    API->>Pricing: Calculate Price
    Pricing-->>API: Price Breakdown
    API->>Validation: Validate Order
    Validation-->>API: Status + Issues
    API->>n8n: Trigger Workflow
    n8n-->>User: Quote/Approval Email
```

## 🏆 Production Readiness

- ✅ TypeScript strict mode
- ✅ Comprehensive error handling
- ✅ Structured logging (Winston)
- ✅ Database migrations
- ✅ Audit trails
- ✅ Rate limiting
- ✅ CORS configuration
- ✅ Docker deployment
- ✅ Health checks
- ✅ Environment-based config

## 📚 Additional Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md) - System architecture deep dive
- [docs/prompt-engineering.md](docs/prompt-engineering.md) - LLM prompt strategies
- [docs/api-documentation.md](docs/api-documentation.md) - Complete API reference
- [docs/er-diagram.md](docs/er-diagram.md) - Database schema
- [WALKTHROUGH_SCRIPT.md](WALKTHROUGH_SCRIPT.md) - Video presentation script

## 🔄 Deployment

### Production Deployment

```bash
# Build and start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

### Scaling

- Scale backend: `docker-compose up -d --scale backend=3`
- Use load balancer (nginx/HAProxy)
- Use managed PostgreSQL (AWS RDS, Google Cloud SQL)
- Use managed n8n (n8n Cloud)

## 🐛 Troubleshooting

### Backend won't start
- Check DATABASE_URL is correct
- Ensure PostgreSQL is running
- Check logs: `docker-compose logs backend`

### Frontend can't connect to API
- Verify VITE_API_URL in frontend/.env
- Check CORS settings in backend

### n8n workflows not triggering
- Verify N8N_WEBHOOK_URL in backend config
- Check n8n logs: `docker-compose logs n8n`

## 🤝 Contributing

This is an interview assignment. Not accepting contributions.

## 📄 License

MIT License - See LICENSE file

## 👤 Author

Built as an interview assignment demonstrating:
- Enterprise-grade architecture
- AI integration best practices
- Production-ready code quality
- Full-stack development expertise

---

**Note**: This system is designed for technical evaluation. It demonstrates production-ready patterns but would require additional features for actual production use (authentication, authorization, payment processing, etc.).

