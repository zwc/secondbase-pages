import * as cdk from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as targets from 'aws-cdk-lib/aws-route53-targets';
import * as acm from 'aws-cdk-lib/aws-certificatemanager';
import { Construct } from 'constructs';

export interface PagesApiStackProps extends cdk.StackProps {
  domain: string;
  certificateArn: string;
  hostedZoneId: string;
}

export class PagesApiStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: PagesApiStackProps) {
    super(scope, id, props);

    // DynamoDB Table for pages tree structure
    const pagesTable = new dynamodb.Table(this, 'PagesTable', {
      tableName: 'pages-tree-structure',
      partitionKey: { name: 'PK', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'SK', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.DESTROY, // Use RETAIN for production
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
      removalPolicy: cdk.RemovalPolicy.DESTROY, // Use RETAIN for production
      autoDeleteObjects: true, // Remove for production
    });

    // Lambda function
    const pagesFunction = new lambda.Function(this, 'PagesFunction', {
      runtime: lambda.Runtime.NODEJS_22_X,
      handler: 'index.handler',
      code: lambda.Code.fromAsset('../dist'),
      environment: {
        PAGES_TABLE_NAME: pagesTable.tableName,
        CONTENT_BUCKET_NAME: contentBucket.bucketName,
      },
      timeout: cdk.Duration.seconds(30),
      loggingFormat: lambda.LoggingFormat.JSON,
      systemLogLevelV2: lambda.SystemLogLevel.WARN,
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
    });

    // API Gateway integration
    const integration = new apigateway.LambdaIntegration(pagesFunction);

    // Add /docs endpoint
    const docsResource = api.root.addResource('docs');
    docsResource.addMethod('GET', integration);

    // Create resource pattern: /{company}/{project}
    const companyResource = api.root.addResource('{company}');
    const projectResource = companyResource.addResource('{project}');

    // Add methods to the project resource
    projectResource.addMethod('GET', integration);
    projectResource.addMethod('POST', integration);
    projectResource.addMethod('PUT', integration);
    projectResource.addMethod('DELETE', integration);

    // Certificate for CloudFront
    const certificate = acm.Certificate.fromCertificateArn(
      this,
      'Certificate',
      props.certificateArn
    );

    // CloudFront distribution
    const distribution = new cloudfront.Distribution(this, 'Distribution', {
      defaultBehavior: {
        origin: new origins.RestApiOrigin(api),
        allowedMethods: cloudfront.AllowedMethods.ALLOW_ALL,
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        cachePolicy: new cloudfront.CachePolicy(this, 'ApiCachePolicy', {
          cachePolicyName: 'PagesApiCachePolicy',
          comment: 'Cache policy for Pages API with query string support',
          defaultTtl: cdk.Duration.seconds(0),
          minTtl: cdk.Duration.seconds(0),
          maxTtl: cdk.Duration.seconds(1),
          queryStringBehavior: cloudfront.CacheQueryStringBehavior.all(),
          headerBehavior: cloudfront.CacheHeaderBehavior.none(),
          cookieBehavior: cloudfront.CacheCookieBehavior.none(),
          enableAcceptEncodingGzip: true,
          enableAcceptEncodingBrotli: true,
        }),
        originRequestPolicy: cloudfront.OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER,
      },
      domainNames: [props.domain],
      certificate: certificate,
    });

    // Route53 record
    const hostedZone = route53.HostedZone.fromHostedZoneAttributes(this, 'HostedZone', {
      hostedZoneId: props.hostedZoneId,
      zoneName: props.domain.split('.').slice(-2).join('.'), // Extract root domain
    });

    new route53.ARecord(this, 'AliasRecord', {
      zone: hostedZone,
      recordName: props.domain,
      target: route53.RecordTarget.fromAlias(new targets.CloudFrontTarget(distribution)),
    });

    // Outputs
    new cdk.CfnOutput(this, 'ApiGatewayUrl', {
      value: api.url,
      description: 'API Gateway URL',
    });

    new cdk.CfnOutput(this, 'CloudFrontUrl', {
      value: `https://${distribution.distributionDomainName}`,
      description: 'CloudFront Distribution URL',
    });

    new cdk.CfnOutput(this, 'CustomDomainUrl', {
      value: `https://${props.domain}`,
      description: 'Custom Domain URL',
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