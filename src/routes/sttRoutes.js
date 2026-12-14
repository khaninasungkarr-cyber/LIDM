const express = require("express");
const multer = require("multer");
const authenticateUser = require("../middleware/authenticateUser");
const { transcribe } = require("../controllers/sttController");
const { uploadDir } = require("../config/uploadStorage");

const router = express.Router();
const upload = multer({ dest: uploadDir });

router.post(
  "/transcribe",
  authenticateUser,
  upload.single("audio"),
  transcribe
);

module.exports = router;
