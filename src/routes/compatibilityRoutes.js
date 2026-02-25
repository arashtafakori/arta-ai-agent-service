const express = require('express');
const router = express.Router();
const compatibilityChatController = require('../controllers/CompatibilityChatController');

router.post('/', compatibilityChatController.chat);

module.exports = router;
