import {
  CreateBucketCommand,
  HeadBucketCommand,
  PutBucketPolicyCommand,
  S3Client,
} from '@aws-sdk/client-s3';

/** Creates the media bucket and allows public reads of files (not listing or writing). */
export const ensureMediaBucket = async () => {
  const { s3Options } = strapi.config.get('plugin::upload.providerOptions') as any;
  const Bucket: string = s3Options.params.Bucket;
  const { params, ...clientOptions } = s3Options;
  const client = new S3Client(clientOptions);

  try {
    await client.send(new HeadBucketCommand({ Bucket }));
  } catch (error: any) {
    if (error?.$metadata?.httpStatusCode !== 404) throw error;
    await client.send(new CreateBucketCommand({ Bucket }));
    strapi.log.info(`Created media bucket "${Bucket}"`);
  }

  await client.send(
    new PutBucketPolicyCommand({
      Bucket,
      Policy: JSON.stringify({
        Version: '2012-10-17',
        Statement: [
          {
            Sid: 'PublicReadFiles',
            Effect: 'Allow',
            Principal: { AWS: ['*'] },
            Action: ['s3:GetObject'],
            Resource: [`arn:aws:s3:::${Bucket}/*`],
          },
        ],
      }),
    })
  );
};
