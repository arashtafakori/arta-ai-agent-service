const express = require('express');
const router = express.Router();
const conversationProfileController = require('../controllers/ConversationProfileController');

router.get('/', conversationProfileController.getByProfile.bind(conversationProfileController));
router.get('/:id/preview', conversationProfileController.getPreview.bind(conversationProfileController));
router.post('/:id/duplicate', conversationProfileController.duplicate.bind(conversationProfileController));
router.get('/:id', conversationProfileController.getById.bind(conversationProfileController));
router.post('/', conversationProfileController.create.bind(conversationProfileController));
router.put('/:id', conversationProfileController.update.bind(conversationProfileController));
router.delete('/:id', conversationProfileController.delete.bind(conversationProfileController));

module.exports = router;
