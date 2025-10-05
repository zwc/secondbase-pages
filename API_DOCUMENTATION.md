# Pages Tree Structure API

A fully functional, purely functional (no classes!) API for managing hierarchical page structures using Bun, DynamoDB, and AWS Lambda.

## Architecture

The API follows a functional programming approach with clear separation of concerns:

- **Core Business Logic** (`src/core/tree-logic.ts`): Pure functions for tree operations
- **DynamoDB Adapter** (`src/adapters/dynamodb.ts`): Functional interface for database operations
- **AWS Implementation** (`src/adapters/aws-dynamodb.ts`): AWS SDK integration (only place with classes)
- **Handler** (`src/handler.ts`): Functional composition of HTTP request handling

## Testing

All tests can run **100% offline** with no AWS connection required:

```bash
bun test
```

The test suite includes:
- 37 tests for pure tree logic functions
- 15 tests for the API handler with mocked DynamoDB operations
- All tests run in ~85ms

## API Endpoint

**Base URL**: `https://px7vksv94l.execute-api.eu-north-1.amazonaws.com/prod/{company}/{project}`

## CRUD Operations

### GET - Query Tree Structure

Retrieve items from the tree with various filtering options.

**Query Parameters:**
- `parent` (number): Include all items with this parent
- `target` (number): Include all children and siblings between parent and target
- `open_root` (boolean): When parent is 0, also include all children of the first root item
- `open_target` (boolean): When target is not 0, also include items that have target as parent
- `search` (text): Filter response on name, slug, idname and id
- `limit` (number): Maximum number of items expected in return

**Examples:**

```bash
# Get all root items
curl "https://px7vksv94l.execute-api.eu-north-1.amazonaws.com/prod/testcompany/testproject?parent=0"

# Get root items and children of first root
curl "https://px7vksv94l.execute-api.eu-north-1.amazonaws.com/prod/testcompany/testproject?parent=0&open_root=true"

# Get items with parent=1
curl "https://px7vksv94l.execute-api.eu-north-1.amazonaws.com/prod/testcompany/testproject?parent=1"

# Search for items
curl "https://px7vksv94l.execute-api.eu-north-1.amazonaws.com/prod/testcompany/testproject?parent=1&search=Child"

# Limit results
curl "https://px7vksv94l.execute-api.eu-north-1.amazonaws.com/prod/testcompany/testproject?parent=0&limit=10"
```

**Response:**
```json
{
  "items": [
    {
      "id": 1,
      "parent": 0,
      "index": 0,
      "type": "set",
      "children": 2,
      "name": "Root Item",
      "sort": false,
      "trash": ""
    }
  ]
}
```

### POST - Create Item

Create a new item in the tree.

**Request Body:**
```json
{
  "parent": 0,
  "type": "set",
  "name": "New Item",
  "sort": false
}
```

**Optional Fields:**
- `language` (string): For type "set" (e.g., "sv", "en")
- `visible` (boolean): For type "page" or "alias"
- `template` (string): For type "page"

**Example:**
```bash
curl -X POST "https://px7vksv94l.execute-api.eu-north-1.amazonaws.com/prod/testcompany/testproject" \
  -H "Content-Type: application/json" \
  -d '{"parent":0,"type":"set","name":"Root Item","sort":false}'
```

**Response:**
```json
{
  "item": {
    "id": 1,
    "parent": 0,
    "index": 0,
    "type": "set",
    "children": 0,
    "name": "Root Item",
    "sort": false,
    "trash": ""
  }
}
```

### PUT - Update Item

Update an existing item.

**Request Body:**
```json
{
  "id": 2,
  "name": "Updated Name",
  "visible": false
}
```

**Example:**
```bash
curl -X PUT "https://px7vksv94l.execute-api.eu-north-1.amazonaws.com/prod/testcompany/testproject" \
  -H "Content-Type: application/json" \
  -d '{"id":2,"name":"Updated Child Page"}'
```

**Response:**
```json
{
  "item": {
    "id": 2,
    "parent": 1,
    "index": 0,
    "type": "page",
    "children": 0,
    "name": "Updated Child Page",
    "sort": false,
    "trash": "",
    "visible": true,
    "template": "default"
  }
}
```

### DELETE - Delete Item

Delete an item from the tree.

**Request Body:**
```json
{
  "id": 2
}
```

**Example:**
```bash
curl -X DELETE "https://px7vksv94l.execute-api.eu-north-1.amazonaws.com/prod/testcompany/testproject" \
  -H "Content-Type: application/json" \
  -d '{"id":2}'
```

**Response:**
```json
{
  "message": "Item deleted successfully"
}
```

## Item Types

- **set**: Container with optional language property
- **page**: Page with visibility and template properties
- **alias**: Alias with visibility property
- **archive**: Archive item
- **trash**: Trashed item

## Response Fields

All items include:
- `id` (number): Database ID
- `parent` (number): Database ID from parent
- `index` (number): Position of item
- `type` (string): Item type
- `children` (number): Number of direct children
- `name` (string): Name of item
- `sort` (boolean): Whether item has manual sorting of children
- `trash` (string): "", "trashed" or "intrash"

Type-specific fields:
- **set**: `language` (string)
- **page**: `visible` (boolean), `template` (string)
- **alias**: `visible` (boolean)

## Infrastructure

### DynamoDB Table: `pages-tree-structure`

**Keys:**
- PK: `{company}#{project}`
- SK: `item#{id}`

**GSI1 (for parent queries):**
- GSI1PK: `{company}#{project}#parent#{parentId}`
- GSI1SK: `index#{index}`

### S3 Bucket: `pages-content-386902432650-eu-north-1`

For storing page content.

## Development

### Build

```bash
bun run build
```

This creates a minified bundle in `dist/index.js` with ESM support.

### Test

```bash
bun test
```

All tests run offline with mocked dependencies.

### Deploy

```bash
bun run deploy
```

or

```bash
cd infrastructure && npx cdk deploy
```

## Project Structure

```
src/
├── core/
│   └── tree-logic.ts       # Pure functions for tree operations
├── adapters/
│   ├── dynamodb.ts         # Functional DynamoDB interface
│   └── aws-dynamodb.ts     # AWS SDK implementation
├── handler.ts              # Lambda handler
└── types.ts                # TypeScript types

test/
├── core/
│   └── tree-logic.test.ts  # Unit tests for pure functions
└── handler.test.ts         # Integration tests with mocks

infrastructure/
├── app.ts                  # CDK app
├── pages-api-stack-simple.ts  # CDK stack definition
└── cdk.json                # CDK config
```

## Functional Programming Approach

This project is 100% functional:

1. **No Classes in Business Logic**: All core logic uses pure functions
2. **Separation of Concerns**: Business logic is completely separate from AWS operations
3. **Dependency Injection**: Database operations are injected, allowing offline testing
4. **Pure Functions**: Core tree operations have no side effects
5. **Higher-Order Functions**: Adapters use HOFs for composability

The only classes used are from the AWS SDK, which are wrapped in functional interfaces.

## Note on CloudFront

The current deployment uses API Gateway directly. To add CloudFront with a custom domain (pages.zwc.se), you'll need to:

1. Create an ACM certificate in **us-east-1** (CloudFront requirement)
2. Update the stack to use `pages-api-stack.ts` instead of `pages-api-stack-simple.ts`
3. Redeploy

For now, use the API Gateway endpoint directly.
