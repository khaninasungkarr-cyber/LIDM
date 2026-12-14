const express = require("express");
const router = express.Router();

const lectureController = require("../controllers/lectureController");
const multer = require("multer");
const path = require("path");

const { uploadDir } = require("../config/uploadStorage");
const authenticateUser = require("../middleware/authenticateUser");

// Semua endpoint lecture wajib login
router.use(authenticateUser);

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },

  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({ storage });

// Rute materi
router.post("/create-note", lectureController.createNote);
router.post(
  "/transcript",
  upload.single("file"),
  lectureController.saveTranscript,
);
router.post(
  "/stream-audio",
  upload.single("audio"),
  lectureController.processMicAudio,
);
router.get("/", lectureController.getAllLectures);

// Rute mind map
router.get("/mindmap/:mindMapId/download", lectureController.downloadMindMap);

// Rute kuis
router.post("/generate-quiz", lectureController.generateQuiz);
router.post("/submit-quiz", lectureController.submitQuizAnswers);

module.exports = router;
