// lambda/onUploadEvent.mjs
import { SQSClient, SendMessageCommand } from "@aws-sdk/client-sqs";

const region = process.env.AWS_REGION || "ap-southeast-2";
const sqs = new SQSClient({ region });

export const handler = async (event) => {
  const qUrl = process.env.Q_URL_VIDEOS_TO_TRANSCODE;
  if (!qUrl) throw new Error("Missing Q_URL_VIDEOS_TO_TRANSCODE");

  for (const r of event.Records ?? []) {
    const bucket = r.s3.bucket.name;
    const key = decodeURIComponent(r.s3.object.key);

    // expected: myName/<videoId>/<filename>
    const [myName, videoId] = key.split("/");

    const msg = {
      bucket, key, videoId, myName,
      wantedFormats: ["mp4-720"],
      requestedAt: new Date().toISOString()
    };

    await sqs.send(new SendMessageCommand({
      QueueUrl: qUrl,
      MessageBody: JSON.stringify(msg)
    }));
  }

  return { ok: true };
};
