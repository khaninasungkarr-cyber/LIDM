const express = require("express");
const router = express.Router();

const { getProfile } = require("../controllers/profileController");
const authenticateUser = require("../middleware/authenticateUser");

router.get("/:userId", authenticateUser, getProfile);

module.exports = router;
