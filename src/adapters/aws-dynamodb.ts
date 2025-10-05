import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, QueryCommand, PutCommand, UpdateCommand, DeleteCommand } from '@aws-sdk/lib-dynamodb';
import type { DynamoDBOperations, QueryParams, PutParams, UpdateParams, DeleteParams } from './dynamodb';
import type { DynamoDBItem } from '../types';

/**
 * Creates a functional DynamoDB operations object from AWS SDK clients
 * This is the only place where we interact with the AWS SDK classes
 */
export const createDynamoDBOperations = (region: string = 'eu-north-1'): DynamoDBOperations => {
  const dynamoClient = new DynamoDBClient({ region });
  const docClient = DynamoDBDocumentClient.from(dynamoClient);

  return {
    query: async (params: QueryParams): Promise<DynamoDBItem[]> => {
      const command = new QueryCommand({
        TableName: params.tableName,
        KeyConditionExpression: params.keyCondition,
        ExpressionAttributeValues: params.expressionAttributeValues,
        ...(params.indexName && { IndexName: params.indexName }),
        ...(params.scanIndexForward !== undefined && { ScanIndexForward: params.scanIndexForward }),
        ...(params.limit && { Limit: params.limit })
      });

      const result = await docClient.send(command);
      return (result.Items || []) as DynamoDBItem[];
    },

    put: async (params: PutParams): Promise<void> => {
      const command = new PutCommand({
        TableName: params.tableName,
        Item: params.item
      });

      await docClient.send(command);
    },

    update: async (params: UpdateParams): Promise<DynamoDBItem | null> => {
      const command = new UpdateCommand({
        TableName: params.tableName,
        Key: params.key,
        UpdateExpression: params.updateExpression,
        ExpressionAttributeValues: params.expressionAttributeValues,
        ...(params.expressionAttributeNames && { ExpressionAttributeNames: params.expressionAttributeNames }),
        ReturnValues: 'ALL_NEW'
      });

      const result = await docClient.send(command);
      return result.Attributes ? (result.Attributes as DynamoDBItem) : null;
    },

    delete: async (params: DeleteParams): Promise<boolean> => {
      const command = new DeleteCommand({
        TableName: params.tableName,
        Key: params.key
      });

      await docClient.send(command);
      return true;
    }
  };
};
