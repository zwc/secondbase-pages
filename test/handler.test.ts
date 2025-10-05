import { describe, test, expect } from 'bun:test';
import { createHandler } from '../src/handler';
import type { APIGatewayProxyEvent } from 'aws-lambda';
import type { DynamoDBOperations } from '../src/adapters/dynamodb';
import type { DynamoDBItem, PageItem } from '../src/types';

// Mock DynamoDB data store
const createMockDataStore = () => {
  const store = new Map<string, DynamoDBItem>();
  
  // Seed with test data
  const testItems: DynamoDBItem[] = [
    {
      PK: 'testco#testproj',
      SK: 'item#1',
      GSI1PK: 'testco#testproj#parent#0',
      GSI1SK: 'index#0',
      id: 1,
      parent: 0,
      index: 0,
      type: 'set',
      children: 2,
      name: 'Root Item',
      sort: false,
      trash: '',
      company: 'testco',
      project: 'testproj'
    },
    {
      PK: 'testco#testproj',
      SK: 'item#2',
      GSI1PK: 'testco#testproj#parent#1',
      GSI1SK: 'index#0',
      id: 2,
      parent: 1,
      index: 0,
      type: 'page',
      children: 0,
      name: 'Child Page',
      sort: false,
      trash: '',
      visible: true,
      template: 'default',
      company: 'testco',
      project: 'testproj'
    },
    {
      PK: 'testco#testproj',
      SK: 'item#3',
      GSI1PK: 'testco#testproj#parent#1',
      GSI1SK: 'index#1',
      id: 3,
      parent: 1,
      index: 1,
      type: 'page',
      children: 0,
      name: 'Another Child',
      sort: false,
      trash: '',
      visible: false,
      template: 'blog',
      company: 'testco',
      project: 'testproj'
    }
  ];

  testItems.forEach(item => {
    store.set(`${item.PK}#${item.SK}`, item);
  });

  return store;
};

// Create mock DynamoDB operations
const createMockDB = (): DynamoDBOperations => {
  const store = createMockDataStore();

  return {
    query: async (params) => {
      const results: DynamoDBItem[] = [];
      
      // Simple query implementation for testing
      if (params.keyCondition.includes('PK = :pk AND SK = :sk')) {
        const key = `${params.expressionAttributeValues[':pk']}#${params.expressionAttributeValues[':sk']}`;
        const item = store.get(key);
        if (item) results.push(item);
      } else if (params.keyCondition.includes('PK = :pk')) {
        const pk = params.expressionAttributeValues[':pk'];
        store.forEach((item) => {
          if (item.PK === pk) results.push(item);
        });
      } else if (params.indexName === 'GSI1' && params.keyCondition.includes('GSI1PK = :gsi1pk')) {
        const gsi1pk = params.expressionAttributeValues[':gsi1pk'];
        store.forEach((item) => {
          if (item.GSI1PK === gsi1pk) results.push(item);
        });
      }

      // Apply limit if specified
      if (params.limit && results.length > params.limit) {
        return results.slice(0, params.limit);
      }

      return results;
    },

    put: async (params) => {
      const item = params.item;
      const key = `${item.PK}#${item.SK}`;
      store.set(key, item);
    },

    update: async (params) => {
      const key = `${params.key.PK}#${params.key.SK}`;
      const item = store.get(key);
      
      if (!item) return null;

      // Simple update implementation
      const updated = { ...item };
      Object.entries(params.expressionAttributeValues).forEach(([attrKey, value]) => {
        const fieldName = attrKey.substring(1); // Remove ':' prefix
        (updated as any)[fieldName] = value;
      });

      store.set(key, updated);
      return updated;
    },

    delete: async (params) => {
      const key = `${params.key.PK}#${params.key.SK}`;
      const exists = store.has(key);
      if (exists) {
        store.delete(key);
      }
      return exists;
    }
  };
};

// Mock event factory
const createMockEvent = (
  httpMethod: string,
  pathParameters: { company: string; project: string } | null = null,
  queryStringParameters: Record<string, string> | null = null,
  body: string | null = null
): APIGatewayProxyEvent => ({
  httpMethod,
  path: pathParameters ? `/${pathParameters.company}/${pathParameters.project}` : '/',
  pathParameters,
  queryStringParameters,
  body,
  headers: {},
  multiValueHeaders: {},
  isBase64Encoded: false,
  requestContext: {} as any,
  resource: '',
  multiValueQueryStringParameters: null,
  stageVariables: null
});

describe('API Handler with Mock DynamoDB', () => {
  test('should handle CORS preflight requests', async () => {
    const mockDB = createMockDB();
    const handler = createHandler(mockDB, 'test-table');
    const event = createMockEvent('OPTIONS');
    const result = await handler(event);

    expect(result.statusCode).toBe(200);
    expect(result.headers).toHaveProperty('Access-Control-Allow-Origin');
  });

  test('should return 400 for missing path parameters', async () => {
    const mockDB = createMockDB();
    const handler = createHandler(mockDB, 'test-table');
    const event = createMockEvent('GET');
    const result = await handler(event);

    expect(result.statusCode).toBe(400);
    const body = JSON.parse(result.body);
    expect(body.error).toBe('Company and project parameters are required');
  });

  test('should handle GET requests and return items', async () => {
    const mockDB = createMockDB();
    const handler = createHandler(mockDB, 'test-table');
    const event = createMockEvent(
      'GET',
      { company: 'testco', project: 'testproj' },
      { parent: '0' }
    );

    const result = await handler(event);

    expect(result.statusCode).toBe(200);
    const body = JSON.parse(result.body);
    expect(body).toHaveProperty('items');
    expect(Array.isArray(body.items)).toBe(true);
    expect(body.items.length).toBe(1); // Only root item
    expect(body.items[0].id).toBe(1);
  });

  test('should handle GET with parent parameter', async () => {
    const mockDB = createMockDB();
    const handler = createHandler(mockDB, 'test-table');
    const event = createMockEvent(
      'GET',
      { company: 'testco', project: 'testproj' },
      { parent: '1' }
    );

    const result = await handler(event);

    expect(result.statusCode).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.items.length).toBe(2); // Two children
    expect(body.items.every((item: PageItem) => item.parent === 1)).toBe(true);
  });

  test('should handle GET with search parameter', async () => {
    const mockDB = createMockDB();
    const handler = createHandler(mockDB, 'test-table');
    const event = createMockEvent(
      'GET',
      { company: 'testco', project: 'testproj' },
      { parent: '1', search: 'Child Page' }
    );

    const result = await handler(event);

    expect(result.statusCode).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.items.length).toBeGreaterThan(0);
    expect(body.items[0].name).toBe('Child Page');
  });

  test('should handle GET with limit parameter', async () => {
    const mockDB = createMockDB();
    const handler = createHandler(mockDB, 'test-table');
    const event = createMockEvent(
      'GET',
      { company: 'testco', project: 'testproj' },
      { parent: '1', limit: '1' }
    );

    const result = await handler(event);

    expect(result.statusCode).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.items.length).toBe(1);
  });

  test('should handle POST requests for creating items', async () => {
    const mockDB = createMockDB();
    const handler = createHandler(mockDB, 'test-table');
    const createData = {
      parent: 0,
      type: 'page',
      name: 'New Test Page',
      visible: true,
      template: 'default'
    };

    const event = createMockEvent(
      'POST',
      { company: 'testco', project: 'testproj' },
      null,
      JSON.stringify(createData)
    );

    const result = await handler(event);

    expect(result.statusCode).toBe(201);
    const body = JSON.parse(result.body);
    expect(body.item).toBeDefined();
    expect(body.item.name).toBe('New Test Page');
    expect(body.item.id).toBeGreaterThan(0);
  });

  test('should return 400 for POST without body', async () => {
    const mockDB = createMockDB();
    const handler = createHandler(mockDB, 'test-table');
    const event = createMockEvent(
      'POST',
      { company: 'testco', project: 'testproj' }
    );

    const result = await handler(event);

    expect(result.statusCode).toBe(400);
    const body = JSON.parse(result.body);
    expect(body.error).toBe('Request body is required');
  });

  test('should handle PUT requests for updating items', async () => {
    const mockDB = createMockDB();
    const handler = createHandler(mockDB, 'test-table');
    const updateData = {
      id: 2,
      name: 'Updated Child Page',
      visible: false
    };

    const event = createMockEvent(
      'PUT',
      { company: 'testco', project: 'testproj' },
      null,
      JSON.stringify(updateData)
    );

    const result = await handler(event);

    expect(result.statusCode).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.item).toBeDefined();
    expect(body.item.name).toBe('Updated Child Page');
    expect(body.item.visible).toBe(false);
  });

  test('should return 400 for PUT without ID', async () => {
    const mockDB = createMockDB();
    const handler = createHandler(mockDB, 'test-table');
    const updateData = { name: 'Updated Name' };

    const event = createMockEvent(
      'PUT',
      { company: 'testco', project: 'testproj' },
      null,
      JSON.stringify(updateData)
    );

    const result = await handler(event);

    expect(result.statusCode).toBe(400);
    const body = JSON.parse(result.body);
    expect(body.error).toBe('Item ID is required for updates');
  });

  test('should return 404 for PUT with non-existent ID', async () => {
    const mockDB = createMockDB();
    const handler = createHandler(mockDB, 'test-table');
    const updateData = { id: 999, name: 'Non-existent' };

    const event = createMockEvent(
      'PUT',
      { company: 'testco', project: 'testproj' },
      null,
      JSON.stringify(updateData)
    );

    const result = await handler(event);

    expect(result.statusCode).toBe(404);
  });

  test('should handle DELETE requests', async () => {
    const mockDB = createMockDB();
    const handler = createHandler(mockDB, 'test-table');
    const deleteData = { id: 3 };

    const event = createMockEvent(
      'DELETE',
      { company: 'testco', project: 'testproj' },
      null,
      JSON.stringify(deleteData)
    );

    const result = await handler(event);

    expect(result.statusCode).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.message).toBe('Item deleted successfully');
  });

  test('should return 400 for DELETE without ID', async () => {
    const mockDB = createMockDB();
    const handler = createHandler(mockDB, 'test-table');
    const event = createMockEvent(
      'DELETE',
      { company: 'testco', project: 'testproj' },
      null,
      JSON.stringify({})
    );

    const result = await handler(event);

    expect(result.statusCode).toBe(400);
    const body = JSON.parse(result.body);
    expect(body.error).toBe('Item ID is required for deletion');
  });

  test('should return 404 for DELETE with non-existent ID', async () => {
    const mockDB = createMockDB();
    const handler = createHandler(mockDB, 'test-table');
    const deleteData = { id: 999 };

    const event = createMockEvent(
      'DELETE',
      { company: 'testco', project: 'testproj' },
      null,
      JSON.stringify(deleteData)
    );

    const result = await handler(event);

    expect(result.statusCode).toBe(404);
  });

  test('should return 405 for unsupported methods', async () => {
    const mockDB = createMockDB();
    const handler = createHandler(mockDB, 'test-table');
    const event = createMockEvent(
      'PATCH',
      { company: 'testco', project: 'testproj' }
    );

    const result = await handler(event);

    expect(result.statusCode).toBe(405);
    const body = JSON.parse(result.body);
    expect(body.error).toBe('Method not allowed');
  });
});