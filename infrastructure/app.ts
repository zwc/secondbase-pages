#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { PagesApiStack } from './pages-api-stack';

const app = new cdk.App();

new PagesApiStack(app, 'PagesApiStack', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.AWS_REGION || 'eu-north-1',
  },
  domain: 'pages.zwc.se',
  certificateArn: 'arn:aws:acm:us-east-1:386902432650:certificate/c9af8e86-3a9e-4862-b327-c6bf5d23a672',
  hostedZoneId: process.env.HOSTED_ZONE_ID!,
});