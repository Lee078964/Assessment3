import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { checkAuth } from '../middleware/auth.js';
import { myConfig } from '../config/runtimeConfig.js';

import { S3Client, DeleteObjectCommand, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, QueryCommand, GetCommand, DeleteCommand } from '@aws-sdk/lib-dynamodb';

import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';

const videoRouter = express.Router();

const onHillS3 = new S3Client({ region: myConfig.region });
const onHillDdb = DynamoDBDocumentClient.from(new DynamoDBClient({ region: myConfig.region }));
const onHillSqs = new SQSClient({ region: myConfig.region }); // for manual enqueue

const myPk = (email) => email;
const mySk = (id) => `video#${id}`;

// Create metadata + presigned PUT/GET
videoRouter.post('/', checkAuth, async (req, res, next) => {
  try {
    const { filename, contentType } = req.body || {};
    if (!filename || !contentType) return res.status(400).json({ error: 'filename and contentType required' });

    const videoId = uuidv4();
    const s3Key = `${req.userData.myName}/${videoId}/${filename}`;

    await onHillDdb.send(new PutCommand({
      TableName: myConfig.ddbTable,
      Item: {
        'qut-username': myPk(req.userData.email),
        sortKey: mySk(videoId),
        videoId,
        key: s3Key,
        filename,
        contentType,
        transcoded: false,
        createdAt: new Date().toISOString()
      }
    }));

    const toPut = new PutObjectCommand({ Bucket: myConfig.s3Bucket, Key: s3Key, ContentType: contentType });
    const putUrl = await getSignedUrl(onHillS3, toPut, { expiresIn: 3600 });

    const toGet = new GetObjectCommand({ Bucket: myConfig.s3Bucket, Key: s3Key });
    const getUrl = await getSignedUrl(onHillS3, toGet, { expiresIn: 3600 });

    res.json({ videoId, putUrl, getUrl });
  } catch (err) { next(err); }
});

// List videos
videoRouter.get('/', checkAuth, async (req, res, next) => {
  try {
    const out = await onHillDdb.send(new QueryCommand({
      TableName: myConfig.ddbTable,
      KeyConditionExpression: '#pk = :val',
      ExpressionAttributeNames: { '#pk': 'qut-username' },
      ExpressionAttributeValues: { ':val': myPk(req.userData.email) }
    }));
    res.json({ items: out.Items ?? [] });
  } catch (err) { next(err); }
});

// Get signed GET url for a video
videoRouter.get('/:id/url', checkAuth, async (req, res, next) => {
  try {
    const id = req.params.id;
    const itemOut = await onHillDdb.send(new GetCommand({
      TableName: myConfig.ddbTable,
      Key: { 'qut-username': myPk(req.userData.email), sortKey: mySk(id) }
    }));
    const item = itemOut.Item;
    if (!item) return res.status(404).json({ error: 'Video not found' });

    const cmd = new GetObjectCommand({ Bucket: myConfig.s3Bucket, Key: item.key });
    const url = await getSignedUrl(onHillS3, cmd, { expiresIn: 3600 });
    res.json({ url });
  } catch (err) { next(err); }
});

// Delete video (DDB + S3)
videoRouter.delete('/:id', checkAuth, async (req, res, next) => {
  try {
    const id = req.params.id;
    const itemOut = await onHillDdb.send(new GetCommand({
      TableName: myConfig.ddbTable,
      Key: { 'qut-username': myPk(req.userData.email), sortKey: mySk(id) }
    }));
    const item = itemOut.Item;
    if (!item) return res.status(404).json({ error: 'Video not found' });

    await onHillDdb.send(new DeleteCommand({
      TableName: myConfig.ddbTable,
      Key: { 'qut-username': myPk(req.userData.email), sortKey: mySk(id) }
    }));

    await onHillS3.send(new DeleteObjectCommand({ Bucket: myConfig.s3Bucket, Key: item.key }));
    res.json({ success: true });
  } catch (err) { next(err); }
});

//
// ---------- Legacy tester endpoints + manual transcode enqueue ----------
//

// POST /media/upload  -> { uploadUrl, video:{id} }
videoRouter.post('/upload', checkAuth, async (req, res, next) => {
  try {
    const { originalName, filename, contentType } = req.body || {};
    const name = filename ?? originalName;
    if (!name || !contentType) return res.status(400).json({ error: 'filename/originalName and contentType required' });

    const videoId = uuidv4();
    const s3Key = `${req.userData.myName}/${videoId}/${name}`;

    await onHillDdb.send(new PutCommand({
      TableName: myConfig.ddbTable,
      Item: {
        'qut-username': myPk(req.userData.email),
        sortKey: mySk(videoId),
        videoId,
        key: s3Key,
        filename: name,
        contentType,
        transcoded: false,
        createdAt: new Date().toISOString()
      }
    }));

    const toPut = new PutObjectCommand({ Bucket: myConfig.s3Bucket, Key: s3Key, ContentType: contentType });
    const uploadUrl = await getSignedUrl(onHillS3, toPut, { expiresIn: 3600 });
    res.json({ uploadUrl, video: { id: videoId } });
  } catch (err) { next(err); }
});

// GET /media/list -> { videos: [...] }
videoRouter.get('/list', checkAuth, async (req, res, next) => {
  try {
    const out = await onHillDdb.send(new QueryCommand({
      TableName: myConfig.ddbTable,
      KeyConditionExpression: '#pk = :val',
      ExpressionAttributeNames: { '#pk': 'qut-username' },
      ExpressionAttributeValues: { ':val': myPk(req.userData.email) }
    }));
    res.json({ videos: out.Items ?? [] });
  } catch (err) { next(err); }
});

// POST /media/transcode/:id -> manual enqueue to SQS (for demo)
videoRouter.post('/transcode/:id', checkAuth, async (req, res, next) => {
  try {
    if (!myConfig.qUrlVideosToTranscode) {
      return res.status(501).json({ error: 'Queue URL not configured' });
    }

    const id = req.params.id;
    const itemOut = await onHillDdb.send(new GetCommand({
      TableName: myConfig.ddbTable,
      Key: { 'qut-username': myPk(req.userData.email), sortKey: mySk(id) }
    }));
    const item = itemOut.Item;
    if (!item) return res.status(404).json({ error: 'Video not found' });

    const msg = {
      bucket: myConfig.s3Bucket,
      key: item.key,
      videoId: id,
      myName: req.userData.myName,
      ownerEmail: req.userData.email,
      wantedFormats: ["mp4-720"], // simple for demo
      requestedAt: new Date().toISOString()
    };

    await onHillSqs.send(new SendMessageCommand({
      QueueUrl: myConfig.qUrlVideosToTranscode,
      MessageBody: JSON.stringify(msg)
    }));

    res.json({ accepted: true, videoId: id });
  } catch (err) { next(err); }
});

export default videoRouter;
