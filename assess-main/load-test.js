// load-test.js
const axios = require("axios");
const fs = require("fs");

const API_BASE_URL = "http://<subdomain>.cab432.com:3000";
const TEST_VIDEO_FILE_PATH = "./test-video.mp4";

let authToken = "";

async function userLogin() {
  const response = await axios.post(`${API_BASE_URL}/auth/login`, { username: "admin", password: "1234Aa!" });
  authToken = response.data.idToken;
}

async function uploadVideo() {
  const metaResponse = await axios.post(
    `${API_BASE_URL}/media/upload`,
    { originalName: "test-video.mp4", contentType: "video/mp4" },
    { headers: { Authorization: `Bearer ${authToken}` } }
  );
  const { uploadUrl, video } = metaResponse.data;
  const fileData = fs.readFileSync(TEST_VIDEO_FILE_PATH);
  await axios.put(uploadUrl, fileData, { headers: { "Content-Type": "video/mp4" } });
  return video.id;
}

async function startTranscode(videoId) {
  await axios.post(`${API_BASE_URL}/media/transcode/${videoId}`, {}, { headers: { Authorization: `Bearer ${authToken}` } });
}

(async () => {
  await userLogin();
  const videoId = await uploadVideo();
  await startTranscode(videoId);
  const list = await axios.get(`${API_BASE_URL}/media/list`, { headers: { Authorization: `Bearer ${authToken}` } });
  console.log("Total videos:", (list.data.videos || []).length);
})();
