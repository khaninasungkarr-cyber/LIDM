const fs = require("fs");
const { transcribeAudio } = require("../services/sttService");

exports.transcribe = async (req, res) => {
  const filePath = req.file?.path;

  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Audio tidak ditemukan",
      });
    }

    const transcript = await transcribeAudio(filePath, req.file.mimetype);

    return res.json({
      success: true,
      transcript,
    });
  } catch (err) {
    console.error(err);

    return res.status(500).json({
      success: false,
      message: err.message,
    });
  } finally {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
};
