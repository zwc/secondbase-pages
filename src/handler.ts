import type { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import type { ApiParams, CreateItemParams, UpdateItemParams } from './types';
import { createDynamoDBOperations } from './adapters/aws-dynamodb';
import { createItem, updateItem, deleteItem, getAllItems } from './adapters/dynamodb';
import { buildTreeResult } from './core/tree-logic';
import { generateSwaggerHTML } from './swagger-ui';

const TABLE_NAME = process.env.PAGES_TABLE_NAME || process.env.TABLE_NAME || 'pages-tree-structure';
const AWS_REGION = process.env.AWS_REGION || 'eu-north-1';

/**
 * Pure function to parse query parameters
 */
const parseQueryParams = (event: APIGatewayProxyEvent): ApiParams => {
  const params: ApiParams = {};
  
  if (event.queryStringParameters) {
    const { parent, target, open_root, open_target, search, limit } = event.queryStringParameters;
    
    if (parent) params.parent = parseInt(parent, 10);
    if (target) params.target = parseInt(target, 10);
    if (open_root) params.open_root = open_root === 'true';
    if (open_target) params.open_target = open_target === 'true';
    if (search) params.search = search;
    if (limit) params.limit = parseInt(limit, 10);
  }
  
  return params;
};

/**
 * Pure function to create HTTP response
 */
const createResponse = (statusCode: number, body: any): APIGatewayProxyResult => ({
  statusCode,
  headers: {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  },
  body: JSON.stringify(body)
});

/**
 * Type for route handler
 */
type RouteHandler = (
  company: string,
  project: string,
  event: APIGatewayProxyEvent
) => Promise<APIGatewayProxyResult>;

/**
 * Higher-order function to create GET handler
 */
const createGetHandler = (db: any, tableName: string): RouteHandler =>
  async (company, project, event) => {
    const queryParams = parseQueryParams(event);
    const allItems = await getAllItems(db, tableName)(company, project);
    
    // If no query parameters provided, return all items
    const hasQueryParams = Object.keys(queryParams).length > 0;
    if (!hasQueryParams) {
      return createResponse(200, { items: allItems });
    }
    
    const items = buildTreeResult(allItems, queryParams);
    return createResponse(200, { items });
  };

/**
 * Higher-order function to create POST handler
 */
const createPostHandler = (db: any, tableName: string): RouteHandler =>
  async (company, project, event) => {
    if (!event.body) {
      return createResponse(400, { error: 'Request body is required' });
    }
    
    const createParams: CreateItemParams = {
      ...JSON.parse(event.body),
      company,
      project
    };
    
    const createdItem = await createItem(db, tableName)(createParams);
    return createResponse(201, { item: createdItem });
  };

/**
 * Higher-order function to create PUT handler
 */
const createPutHandler = (db: any, tableName: string): RouteHandler =>
  async (company, project, event) => {
    if (!event.body) {
      return createResponse(400, { error: 'Request body is required' });
    }
    
    const updateData = JSON.parse(event.body);
    if (!updateData.id) {
      return createResponse(400, { error: 'Item ID is required for updates' });
    }
    
    const updateParams: UpdateItemParams = {
      ...updateData,
      company,
      project
    };
    
    const updatedItem = await updateItem(db, tableName)(updateParams);
    if (!updatedItem) {
      return createResponse(404, { error: 'Item not found' });
    }
    
    return createResponse(200, { item: updatedItem });
  };

/**
 * Higher-order function to create DELETE handler
 */
const createDeleteHandler = (db: any, tableName: string): RouteHandler =>
  async (company, project, event) => {
    const deleteBody = event.body ? JSON.parse(event.body) : {};
    if (!deleteBody.id) {
      return createResponse(400, { error: 'Item ID is required for deletion' });
    }
    
    const deleted = await deleteItem(db, tableName)(company, project, deleteBody.id);
    if (!deleted) {
      return createResponse(404, { error: 'Item not found' });
    }
    
    return createResponse(200, { message: 'Item deleted successfully' });
  };

/**
 * Route dispatcher - maps HTTP methods to handlers
 */
const createRouteDispatcher = (db: any, tableName: string) => {
  const handlers: Record<string, RouteHandler> = {
    'GET': createGetHandler(db, tableName),
    'POST': createPostHandler(db, tableName),
    'PUT': createPutHandler(db, tableName),
    'DELETE': createDeleteHandler(db, tableName)
  };

  return (method: string, company: string, project: string, event: APIGatewayProxyEvent) => {
    const handler = handlers[method];
    if (!handler) {
      return Promise.resolve(createResponse(405, { error: 'Method not allowed' }));
    }
    return handler(company, project, event);
  };
};

/**
 * Main handler - composition of all functionality
 */
export const handler = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
  try {
    // Handle CORS preflight
    if (event.httpMethod === 'OPTIONS') {
      return createResponse(200, {});
    }

    // Handle /docs route
    if (event.path === '/docs' || event.path === '/prod/docs') {
      return {
        statusCode: 200,
        headers: {
          'Content-Type': 'text/html',
          'Access-Control-Allow-Origin': '*',
        },
        body: generateSwaggerHTML()
      };
    }

    // Validate path parameters
    const pathParams = event.pathParameters;
    if (!pathParams?.company || !pathParams?.project) {
      return createResponse(400, { error: 'Company and project parameters are required' });
    }

    const { company, project } = pathParams;
    
    // Create dependencies
    const db = createDynamoDBOperations(AWS_REGION);
    const dispatch = createRouteDispatcher(db, TABLE_NAME);
    
    // Dispatch to appropriate handler
    return await dispatch(event.httpMethod, company, project, event);
  } catch (error) {
    console.error('Handler error:', error);
    return createResponse(500, { 
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

/**
 * Factory function to create a testable handler with injected dependencies
 */
export const createHandler = (db: any, tableName: string) =>
  async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
    try {
      if (event.httpMethod === 'OPTIONS') {
        return createResponse(200, {});
      }

      const pathParams = event.pathParameters;
      if (!pathParams?.company || !pathParams?.project) {
        return createResponse(400, { error: 'Company and project parameters are required' });
      }

      const { company, project } = pathParams;
      const dispatch = createRouteDispatcher(db, tableName);
      
      return await dispatch(event.httpMethod, company, project, event);
    } catch (error) {
      console.error('Handler error:', error);
      return createResponse(500, { 
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };