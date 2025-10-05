import * as cdk from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as s3 from 'aws-cdk-lib/aws-s3';
import { Construct } from 'constructs';

export class PagesApiStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // DynamoDB Table for pages tree structure
    const pagesTable = new dynamodb.Table(this, 'PagesTable', {
      tableName: 'pages-tree-structure',
      partitionKey: { name: 'PK', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'SK', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // GSI for querying by parent
    pagesTable.addGlobalSecondaryIndex({
      indexName: 'GSI1',
      partitionKey: { name: 'GSI1PK', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'GSI1SK', type: dynamodb.AttributeType.STRING },
    });

    // S3 Bucket for page content
    const contentBucket = new s3.Bucket(this, 'ContentBucket', {
      bucketName: `pages-content-${this.account}-${this.region}`,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
      cors: [
        {
          allowedMethods: [
            s3.HttpMethods.GET,
            s3.HttpMethods.PUT,
            s3.HttpMethods.POST,
            s3.HttpMethods.DELETE,
          ],
          allowedOrigins: ['*'],
          allowedHeaders: ['*'],
        },
      ],
    });

    // Lambda function
    const pagesFunction = new lambda.Function(this, 'PagesFunction', {
      runtime: lambda.Runtime.NODEJS_20_X,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('../dist'),
      environment: {
        PAGES_TABLE_NAME: pagesTable.tableName,
        CONTENT_BUCKET_NAME: contentBucket.bucketName,
        AWS_NODEJS_CONNECTION_REUSE_ENABLED: '1',
      },
      timeout: cdk.Duration.seconds(30),
      memorySize: 512,
    });

    // Grant permissions
    pagesTable.grantReadWriteData(pagesFunction);
    contentBucket.grantReadWrite(pagesFunction);

    // API Gateway
    const api = new apigateway.RestApi(this, 'PagesApi', {
      restApiName: 'Pages API',
      description: 'API for managing pages tree structure',
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: ['Content-Type', 'X-Amz-Date', 'Authorization', 'X-Api-Key'],
      },
      deployOptions: {
        stageName: 'prod',
        throttlingRateLimit: 100,
        throttlingBurstLimit: 200,
      },
    });

    // API Gateway integration
    const integration = new apigateway.LambdaIntegration(pagesFunction, {
      proxy: true,
    });

    // Create resource pattern: /{company}/{project}
    const companyResource = api.root.addResource('{company}');
    const projectResource = companyResource.addResource('{project}');

    // Add methods to the project resource
    projectResource.addMethod('GET', integration);
    projectResource.addMethod('POST', integration);
    projectResource.addMethod('PUT', integration);
    projectResource.addMethod('DELETE', integration);

    // Outputs
    new cdk.CfnOutput(this, 'ApiGatewayUrl', {
      value: api.url,
      description: 'API Gateway URL',
    });

    new cdk.CfnOutput(this, 'ApiEndpoint', {
      value: `${api.url}${companyResource.path}/${projectResource.path}`,
      description: 'API Endpoint Pattern',
    });

    new cdk.CfnOutput(this, 'DynamoDBTableName', {
      value: pagesTable.tableName,
      description: 'DynamoDB Table Name',
    });

    new cdk.CfnOutput(this, 'S3BucketName', {
      value: contentBucket.bucketName,
      description: 'S3 Content Bucket Name',
    });
  }
}
