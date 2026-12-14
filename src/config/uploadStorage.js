const fs = require("fs");
const path = require("path");

const isVercel = process.env.VERCEL === "1";

const uploadDir = isVercel
  ? path.join("/tmp", "noteflow-uploads")
  : path.join(__dirname, "../uploads");

fs.mkdirSync(uploadDir, { recursive: true });

module.exports = { uploadDir };
