import { S3Client, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { SQSClient, ReceiveMessageCommand, DeleteMessageCommand } from "@aws-sdk/client-sqs";
import { spawn } from "node:child_process";

const region = process.env.AWS_REGION || "ap-southeast-2";
const table = process.env.DDB_TABLE_VIDEOS;
const bucket = process.env.S3_BUCKET_VIDEOS;
const qUrl = process.env.Q_URL_VIDEOS_TO_TRANSCODE;

if (!table || !bucket || !qUrl) {
  console.error("Missing env: DDB_TABLE_VIDEOS / S3_BUCKET_VIDEOS / Q_URL_VIDEOS_TO_TRANSCODE");
  process.exit(1);
}

const s3 = new S3Client({ region });
const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({ region }));
const sqs = new SQSClient({ region });

function runFfmpeg720p(buffer) {
  return new Promise((resolve, reject) => {
    const ff = spawn("ffmpeg", ["-i", "pipe:0", "-vf", "scale=-2:720", "-c:v", "libx264", "-preset", "veryfast", "-c:a", "aac", "-movflags", "+faststart", "-f", "mp4", "pipe:1"]);
    const chunks = [];
    ff.stdout.on("data", d => chunks.push(d));
    ff.stderr.on("data", d => process.stderr.write(d));
    ff.on("close", (code) => code === 0 ? resolve(Buffer.concat(chunks)) : reject(new Error("ffmpeg exit " + code)));
    ff.stdin.end(buffer);
  });
}

async function handleOne(msg) {
  const body = JSON.parse(msg.Body);
  const { bucket: srcBucket, key, videoId, myName, ownerEmail } = body;

  // download source
  const get = await s3.send(new GetObjectCommand({ Bucket: srcBucket, Key: key }));
  const srcBuf = await get.Body.transformToByteArray();

  // transcode
  const outBuf = await runFfmpeg720p(Buffer.from(srcBuf));
  const outKey = `${myName}/${videoId}/converted-720.mp4`;

  // upload
  await s3.send(new PutObjectCommand({ Bucket: bucket, Key: outKey, Body: outBuf, ContentType: "video/mp4" }));

  // mark DDB (PK: email if present, else myName; SK: video#id)
  const pk = ownerEmail ?? myName;
  await ddb.send(new UpdateCommand({
    TableName: table,
    Key: { "qut-username": pk, "sortKey": `video#${videoId}` },
    UpdateExpression: "SET transcoded = :t, formats = list_append(if_not_exists(formats, :empty), :f)",
    ExpressionAttributeValues: {
      ":t": true,
      ":empty": [],
      ":f": [{ type: "mp4-720", key: outKey, readyAt: new Date().toISOString() }]
    }
  }));
}

async function loop() {
  console.log("workerTranscoder: started polling", qUrl);
  while (true) {
    try {
      const res = await sqs.send(new ReceiveMessageCommand({
        QueueUrl: qUrl, MaxNumberOfMessages: 1, WaitTimeSeconds: 20, VisibilityTimeout: 300
      }));
      for (const m of res.Messages ?? []) {
        try {
          await handleOne(m);
          await sqs.send(new DeleteMessageCommand({ QueueUrl: qUrl, ReceiptHandle: m.ReceiptHandle }));
        } catch (e) {
          console.error("job failed:", e);
          // message will become visible again; after maxReceiveCount it moves to DLQ
        }
      }
    } catch (e) {
      console.error("poll error:", e);
      await new Promise(r => setTimeout(r, 3000));
    }
  }
}

loop().catch(e => { console.error(e); process.exit(1); });
