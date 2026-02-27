const express = require('express');
const router = express.Router();
const chatConversationController = require('../controllers/ChatConversationController');

router.get('/', chatConversationController.getByProfile.bind(chatConversationController));
router.get('/:id/preview', chatConversationController.getPreview.bind(chatConversationController));
router.post('/:id/duplicate', chatConversationController.duplicate.bind(chatConversationController));
router.get('/:id', chatConversationController.getById.bind(chatConversationController));
router.post('/', chatConversationController.create.bind(chatConversationController));
router.put('/:id', chatConversationController.update.bind(chatConversationController));
router.delete('/:id', chatConversationController.delete.bind(chatConversationController));

module.exports = router;
