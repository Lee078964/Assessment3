// db.mjs
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand, QueryCommand, GetCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { loadMyConfig } from "./config/cloudConfig.js";

const theRegion = process.env.AWS_REGION || "ap-southeast-2";
const ddbDoc = DynamoDBDocumentClient.from(new DynamoDBClient({ region: theRegion }));

const myPk = (email) => email;
const mySk = (id) => `video#${id}`;

export async function saveVideoRecord(videoData) {
  const { DDB_TABLE_VIDEOS } = await loadMyConfig();
  const { ownerEmail, id } = videoData;
  await ddbDoc.send(new PutCommand({
    TableName: DDB_TABLE_VIDEOS,
    Item: {
      "qut-username": myPk(ownerEmail),
      sortKey: mySk(id),
      ...videoData
    }
  }));
  return videoData;
}

export async function getUserVideos(ownerEmail) {
  const { DDB_TABLE_VIDEOS } = await loadMyConfig();
  const out = await ddbDoc.send(new QueryCommand({
    TableName: DDB_TABLE_VIDEOS,
    KeyConditionExpression: "#pk = :v",
    ExpressionAttributeNames: { "#pk": "qut-username" },
    ExpressionAttributeValues: { ":v": myPk(ownerEmail) }
  }));
  return out.Items ?? [];
}

export async function getVideoRecord(ownerEmail, videoId) {
  const { DDB_TABLE_VIDEOS } = await loadMyConfig();
  const out = await ddbDoc.send(new GetCommand({
    TableName: DDB_TABLE_VIDEOS,
    Key: { "qut-username": myPk(ownerEmail), sortKey: mySk(videoId) }
  }));
  return out.Item ?? null;
}

export async function updateTranscodeStatus(ownerEmail, videoId, formatInfo) {
  const { DDB_TABLE_VIDEOS } = await loadMyConfig();
  await ddbDoc.send(new UpdateCommand({
    TableName: DDB_TABLE_VIDEOS,
    Key: { "qut-username": myPk(ownerEmail), sortKey: mySk(videoId) },
    UpdateExpression: "SET transcoded = :t, formats = list_append(if_not_exists(formats, :empty), :f)",
    ExpressionAttributeValues: {
      ":t": true,
      ":empty": [],
      ":f": [formatInfo]
    }
  }));
}
