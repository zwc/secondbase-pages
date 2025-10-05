import type { DynamoDBItem, CreateItemParams, UpdateItemParams, PageItem } from '../types';

/**
 * Type for DynamoDB client operations (functional interface)
 */
export type DynamoDBOperations = {
  query: (params: QueryParams) => Promise<DynamoDBItem[]>;
  put: (params: PutParams) => Promise<void>;
  update: (params: UpdateParams) => Promise<DynamoDBItem | null>;
  delete: (params: DeleteParams) => Promise<boolean>;
};

export type QueryParams = {
  tableName: string;
  keyCondition: string;
  expressionAttributeValues: Record<string, any>;
  indexName?: string;
  scanIndexForward?: boolean;
  limit?: number;
};

export type PutParams = {
  tableName: string;
  item: DynamoDBItem;
};

export type UpdateParams = {
  tableName: string;
  key: { PK: string; SK: string };
  updateExpression: string;
  expressionAttributeValues: Record<string, any>;
  expressionAttributeNames?: Record<string, string>;
};

export type DeleteParams = {
  tableName: string;
  key: { PK: string; SK: string };
};

/**
 * Pure function to convert DynamoDBItem to PageItem
 */
const toPageItem = (item: DynamoDBItem): PageItem => ({
  id: item.id,
  parent: item.parent,
  index: item.index,
  type: item.type as any,
  children: item.children,
  name: item.name,
  sort: item.sort,
  trash: item.trash as any,
  ...(item.language && { language: item.language }),
  ...(item.visible !== undefined && { visible: item.visible }),
  ...(item.template && { template: item.template })
});

/**
 * Pure function to build DynamoDB keys
 */
const buildKeys = (company: string, project: string, id?: number) => ({
  PK: `${company}#${project}`,
  SK: id !== undefined ? `item#${id}` : ''
});

/**
 * Pure function to build GSI keys
 */
const buildGSIKeys = (company: string, project: string, parent: number, index: number) => ({
  GSI1PK: `${company}#${project}#parent#${parent}`,
  GSI1SK: `index#${index}`
});

/**
 * Higher-order function to get next ID
 */
export const getNextId = (db: DynamoDBOperations, tableName: string) => 
  async (company: string, project: string): Promise<number> => {
    const items = await db.query({
      tableName,
      keyCondition: 'PK = :pk',
      expressionAttributeValues: {
        ':pk': `${company}#${project}`
      }
    });

    if (items.length === 0) return 1;
    
    // Find max ID numerically (can't rely on SK string sorting for numeric values > 9)
    const maxId = items.reduce((max, item) => Math.max(max, item.id), 0);
    return maxId + 1;
  };

/**
 * Higher-order function to update parent's children count
 */
export const updateParentChildrenCount = (db: DynamoDBOperations, tableName: string) =>
  async (company: string, project: string, parentId: number, increment: number): Promise<void> => {
    if (parentId === 0) return;

    await db.update({
      tableName,
      key: buildKeys(company, project, parentId),
      updateExpression: 'SET children = children + :inc',
      expressionAttributeValues: {
        ':inc': increment
      }
    });
  };

/**
 * Higher-order function to create an item
 */
export const createItem = (db: DynamoDBOperations, tableName: string) =>
  async (params: CreateItemParams): Promise<PageItem> => {
    const { company, project, parent, type, name, sort = false, language, visible, template } = params;
    
    const id = await getNextId(db, tableName)(company, project);
    
    // Get the highest index for this parent
    const siblings = await db.query({
      tableName,
      indexName: 'GSI1',
      keyCondition: 'GSI1PK = :gsi1pk',
      expressionAttributeValues: {
        ':gsi1pk': `${company}#${project}#parent#${parent}`
      },
      scanIndexForward: false,
      limit: 1
    });

    const index = siblings.length > 0 ? siblings[0].index + 1 : 0;

    const item: DynamoDBItem = {
      ...buildKeys(company, project, id),
      ...buildGSIKeys(company, project, parent, index),
      id,
      parent,
      index,
      type,
      children: 0,
      name,
      sort,
      trash: '',
      company,
      project,
      ...(language && { language }),
      ...(visible !== undefined && { visible }),
      ...(template && { template })
    };

    await db.put({ tableName, item });
    await updateParentChildrenCount(db, tableName)(company, project, parent, 1);

    return toPageItem(item);
  };

/**
 * Higher-order function to update an item
 */
export const updateItem = (db: DynamoDBOperations, tableName: string) =>
  async (params: UpdateItemParams): Promise<PageItem | null> => {
    const { company, project, id, ...updateFields } = params;
    
    const updateExpressions: string[] = [];
    const expressionAttributeValues: Record<string, any> = {};
    const expressionAttributeNames: Record<string, string> = {};

    Object.entries(updateFields).forEach(([key, value]) => {
      if (value !== undefined) {
        updateExpressions.push(`#${key} = :${key}`);
        expressionAttributeValues[`:${key}`] = value;
        expressionAttributeNames[`#${key}`] = key;
      }
    });

    if (updateExpressions.length === 0) return null;

    const result = await db.update({
      tableName,
      key: buildKeys(company, project, id),
      updateExpression: `SET ${updateExpressions.join(', ')}`,
      expressionAttributeValues,
      expressionAttributeNames
    });

    return result ? toPageItem(result) : null;
  };

/**
 * Higher-order function to delete an item
 */
export const deleteItem = (db: DynamoDBOperations, tableName: string) =>
  async (company: string, project: string, id: number): Promise<boolean> => {
    // First get the item to know its parent
    const items = await db.query({
      tableName,
      keyCondition: 'PK = :pk AND SK = :sk',
      expressionAttributeValues: {
        ':pk': `${company}#${project}`,
        ':sk': `item#${id}`
      }
    });

    if (items.length === 0) return false;

    const item = items[0];
    await db.delete({
      tableName,
      key: buildKeys(company, project, id)
    });

    await updateParentChildrenCount(db, tableName)(company, project, item.parent, -1);

    return true;
  };

/**
 * Higher-order function to get items by parent
 */
export const getItemsByParent = (db: DynamoDBOperations, tableName: string) =>
  async (company: string, project: string, parent: number): Promise<PageItem[]> => {
    const items = await db.query({
      tableName,
      indexName: 'GSI1',
      keyCondition: 'GSI1PK = :gsi1pk',
      expressionAttributeValues: {
        ':gsi1pk': `${company}#${project}#parent#${parent}`
      },
      scanIndexForward: true
    });

    return items.map(toPageItem);
  };

/**
 * Higher-order function to get all items for a company/project
 */
export const getAllItems = (db: DynamoDBOperations, tableName: string) =>
  async (company: string, project: string): Promise<PageItem[]> => {
    const items = await db.query({
      tableName,
      keyCondition: 'PK = :pk',
      expressionAttributeValues: {
        ':pk': `${company}#${project}`
      }
    });

    return items.map(toPageItem);
  };

/**
 * Higher-order function to get a single item by id
 */
export const getItemById = (db: DynamoDBOperations, tableName: string) =>
  async (company: string, project: string, id: number): Promise<PageItem | null> => {
    const items = await db.query({
      tableName,
      keyCondition: 'PK = :pk AND SK = :sk',
      expressionAttributeValues: {
        ':pk': `${company}#${project}`,
        ':sk': `item#${id}`
      }
    });

    return items.length > 0 ? toPageItem(items[0]) : null;
  };
