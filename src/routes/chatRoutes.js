const express = require('express');
const router = express.Router();
const chatController = require('../controllers/ChatController');

router.post('/', chatController.chat);
router.get('/get-or-create', chatController.getOrCreateChat);
router.put('/:id', chatController.updateChat);

module.exports = router;
