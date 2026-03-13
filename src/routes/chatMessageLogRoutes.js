const express = require('express');
const router = express.Router();
const chatMessageLogController = require('../controllers/ChatMessageLogController');

router.get('/', chatMessageLogController.getLogsBySession.bind(chatMessageLogController));
router.get('/message/:messageId', chatMessageLogController.getLogsByMessageId.bind(chatMessageLogController));
router.get('/:id', chatMessageLogController.getLogById.bind(chatMessageLogController));

module.exports = router;
