const express = require('express');
const router = express.Router();
const chatSessionController = require('../controllers/ChatSessionController');

router.get('/', chatSessionController.getSessions.bind(chatSessionController));
router.post('/', chatSessionController.create.bind(chatSessionController));
router.post('/:chatSessionId/messages', chatSessionController.addMessage.bind(chatSessionController));
router.get('/:id', chatSessionController.getSessionWithMessages.bind(chatSessionController));
router.put('/title', chatSessionController.updateTitle.bind(chatSessionController));
router.put('/:id', chatSessionController.update.bind(chatSessionController));
router.delete('/:id', chatSessionController.delete.bind(chatSessionController));

module.exports = router;
