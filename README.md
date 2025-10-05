# Pages Tree Structure API

A 100% functional API for managing hierarchical page structures, built with Bun, DynamoDB, and AWS Lambda using TDD principles.

## 🎯 Key Features

- **100% Functional**: No classes, only pure functions (except AWS SDK wrappers)
- **Fully Tested**: 52 tests, all run offline without AWS connection
- **Separation of Concerns**: Business logic completely separated from AWS operations
- **Type-Safe**: Full TypeScript coverage
- **Production Ready**: Deployed on AWS with Lambda, API Gateway, and DynamoDB

## 🚀 Quick Start

### Install Dependencies

```bash
bun install
```

### Run Tests

All tests run **100% offline**:

```bash
bun test
```

### Build

```bash
bun run build
```

### Deploy

```bash
bun run deploy
```

## 📡 API Endpoint

**Live API**: `https://px7vksv94l.execute-api.eu-north-1.amazonaws.com/prod/{company}/{project}`

**Example Usage**:

```bash
# Create a root item
curl -X POST "https://px7vksv94l.execute-api.eu-north-1.amazonaws.com/prod/mycompany/myproject" \
  -H "Content-Type: application/json" \
  -d '{"parent":0,"type":"set","name":"Root Item","sort":false}'

# Get all root items
curl "https://px7vksv94l.execute-api.eu-north-1.amazonaws.com/prod/mycompany/myproject?parent=0"
```

See [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) for complete API reference.

## 🏗️ Architecture

### Functional Design

```
src/
├── core/
│   └── tree-logic.ts       # Pure functions (no side effects)
├── adapters/
│   ├── dynamodb.ts         # Functional DB interface
│   └── aws-dynamodb.ts     # AWS SDK wrapper
├── handler.ts              # Functional composition
└── types.ts                # Type definitions
```

### Test Structure

```
test/
├── core/
│   └── tree-logic.test.ts  # 37 tests for pure functions
└── handler.test.ts         # 15 tests with mocked DB
```

All tests use **dependency injection** and **mocked data** to run completely offline.

## 🧪 Testing Philosophy

The codebase follows TDD with complete separation:

1. **Core Logic**: Pure functions tested in isolation
2. **Adapters**: Functional interfaces that can be mocked
3. **Handler**: Tested with injected mock dependencies

No test requires AWS connection or external services.

## 📊 Infrastructure

### Resources

- **DynamoDB**: `pages-tree-structure` table with GSI for parent queries
- **S3**: `pages-content-*` bucket for page content
- **Lambda**: Node.js 20 runtime with ESM support
- **API Gateway**: REST API with CORS enabled

### AWS Stack

```
infrastructure/
├── app.ts                          # CDK app entry
├── pages-api-stack-simple.ts      # Current deployment
└── pages-api-stack.ts             # Full stack with CloudFront (requires us-east-1 cert)
```

## 🛠️ Development

### Commands

```bash
# Run tests
bun test

# Build Lambda bundle
bun run build

# Deploy to AWS
bun run deploy

# Watch mode (development)
bun run dev
```

### Environment Variables

Create a `.env` file with:

```env
AWS_ACCESS_KEY_ID=your_key
AWS_SECRET_ACCESS_KEY=your_secret
AWS_REGION=eu-north-1
```

For production deployment with CloudFront:

```env
CERTIFICATE_ARN=arn:aws:acm:us-east-1:...
HOSTED_ZONE_ID=Z...
```

## 📝 API Features

- **Tree Queries**: Get items by parent with flexible filtering
- **Search**: Filter items by name or ID
- **Pagination**: Limit results
- **Tree Navigation**: `open_root`, `open_target` for hierarchical navigation
- **Full CRUD**: Create, Read, Update, Delete operations
- **Type Support**: Set, Page, Alias, Archive, Trash

## 🎓 Functional Programming Principles

This project demonstrates:

1. **Pure Functions**: All core logic has no side effects
2. **Higher-Order Functions**: Adapters use HOFs for composability
3. **Function Composition**: Handler built from composed functions
4. **Immutability**: No mutation of data structures
5. **Dependency Injection**: For testability without mocks

## 📦 Tech Stack

- **Runtime**: Bun
- **Language**: TypeScript
- **Cloud**: AWS (Lambda, API Gateway, DynamoDB, S3)
- **Infrastructure**: CDK
- **Testing**: Bun test runner

## 🔒 Production Considerations

Current deployment uses:
- `DESTROY` removal policy (change to `RETAIN` for production)
- Public API access (add authentication for production)
- Direct API Gateway endpoint (CloudFront requires us-east-1 certificate)

## 📚 Documentation

- [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) - Complete API reference
- [src/types.ts](./src/types.ts) - TypeScript type definitions
- [test/](./test/) - Test suite examples

## ✅ Test Coverage

- 52 tests total
- 100% offline execution
- ~85ms execution time
- Zero external dependencies for tests

---

Built with ❤️ using Bun and functional programming principles