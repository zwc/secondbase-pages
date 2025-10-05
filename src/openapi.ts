export const openApiSpec = {
  openapi: '3.0.0',
  info: {
    title: 'Pages Tree Structure API',
    version: '1.0.0',
    description: 'A functional API for managing hierarchical page structures',
    contact: {
      name: 'API Support',
    }
  },
  servers: [
    {
      url: 'https://pages.zwc.se',
      description: 'Production server'
    }
  ],
  paths: {
    '/{company}/{project}': {
      get: {
        summary: 'Query tree structure',
        description: 'Retrieve items from the tree with various filtering options',
        parameters: [
          {
            name: 'company',
            in: 'path',
            required: true,
            schema: { type: 'string' },
            description: 'Company identifier'
          },
          {
            name: 'project',
            in: 'path',
            required: true,
            schema: { type: 'string' },
            description: 'Project identifier'
          },
          {
            name: 'parent',
            in: 'query',
            schema: { type: 'integer' },
            description: 'Include all items with this parent'
          },
          {
            name: 'target',
            in: 'query',
            schema: { type: 'integer' },
            description: 'Include all children and siblings between parent and target'
          },
          {
            name: 'open_root',
            in: 'query',
            schema: { type: 'boolean' },
            description: 'When parent is 0, also include all children of the first root item'
          },
          {
            name: 'open_target',
            in: 'query',
            schema: { type: 'boolean' },
            description: 'When target is not 0, also include items that have target as parent'
          },
          {
            name: 'search',
            in: 'query',
            schema: { type: 'string' },
            description: 'Filter response on name and id'
          },
          {
            name: 'limit',
            in: 'query',
            schema: { type: 'integer' },
            description: 'Maximum number of items expected in return'
          }
        ],
        responses: {
          '200': {
            description: 'Successful response',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    items: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/PageItem' }
                    }
                  }
                }
              }
            }
          }
        }
      },
      post: {
        summary: 'Create item',
        description: 'Create a new item in the tree',
        parameters: [
          {
            name: 'company',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'project',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/CreateItemRequest' }
            }
          }
        },
        responses: {
          '201': {
            description: 'Item created',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    item: { $ref: '#/components/schemas/PageItem' }
                  }
                }
              }
            }
          }
        }
      },
      put: {
        summary: 'Update item',
        description: 'Update an existing item',
        parameters: [
          {
            name: 'company',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'project',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/UpdateItemRequest' }
            }
          }
        },
        responses: {
          '200': {
            description: 'Item updated',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    item: { $ref: '#/components/schemas/PageItem' }
                  }
                }
              }
            }
          },
          '404': {
            description: 'Item not found'
          }
        }
      },
      delete: {
        summary: 'Delete item',
        description: 'Delete an item from the tree',
        parameters: [
          {
            name: 'company',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          },
          {
            name: 'project',
            in: 'path',
            required: true,
            schema: { type: 'string' }
          }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['id'],
                properties: {
                  id: { type: 'integer' }
                }
              }
            }
          }
        },
        responses: {
          '200': {
            description: 'Item deleted',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    message: { type: 'string' }
                  }
                }
              }
            }
          },
          '404': {
            description: 'Item not found'
          }
        }
      }
    }
  },
  components: {
    schemas: {
      PageItem: {
        type: 'object',
        required: ['id', 'parent', 'index', 'type', 'children', 'name', 'sort', 'trash'],
        properties: {
          id: { type: 'integer', description: 'Database ID' },
          parent: { type: 'integer', description: 'Database ID from parent' },
          index: { type: 'integer', description: 'Position of item' },
          type: { 
            type: 'string', 
            enum: ['set', 'page', 'alias', 'archive', 'trash'],
            description: 'Item type'
          },
          children: { type: 'integer', description: 'Number of direct children' },
          name: { type: 'string', description: 'Name of item' },
          sort: { type: 'boolean', description: 'Whether item has manual sorting of children' },
          trash: { 
            type: 'string', 
            enum: ['', 'trashed', 'intrash'],
            description: 'Trash status'
          },
          language: { type: 'string', description: 'Language code (for type "set")' },
          visible: { type: 'boolean', description: 'Visibility (for type "page" or "alias")' },
          template: { type: 'string', description: 'Template name (for type "page")' }
        }
      },
      CreateItemRequest: {
        type: 'object',
        required: ['parent', 'type', 'name'],
        properties: {
          parent: { type: 'integer' },
          type: { 
            type: 'string', 
            enum: ['set', 'page', 'alias', 'archive', 'trash']
          },
          name: { type: 'string' },
          sort: { type: 'boolean' },
          language: { type: 'string' },
          visible: { type: 'boolean' },
          template: { type: 'string' }
        }
      },
      UpdateItemRequest: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'integer' },
          parent: { type: 'integer' },
          index: { type: 'integer' },
          type: { 
            type: 'string', 
            enum: ['set', 'page', 'alias', 'archive', 'trash']
          },
          name: { type: 'string' },
          sort: { type: 'boolean' },
          trash: { 
            type: 'string', 
            enum: ['', 'trashed', 'intrash']
          },
          language: { type: 'string' },
          visible: { type: 'boolean' },
          template: { type: 'string' }
        }
      }
    }
  }
};
