const express = require('express');
const router = express.Router();
const chatOptionController = require('../controllers/ChatOptionController');

router.get('/', chatOptionController.getByProfile.bind(chatOptionController));
router.get('/:id/preview', chatOptionController.getPreview.bind(chatOptionController));
router.post('/:id/duplicate', chatOptionController.duplicate.bind(chatOptionController));
router.get('/:id', chatOptionController.getById.bind(chatOptionController));
router.post('/', chatOptionController.create.bind(chatOptionController));
router.put('/:id', chatOptionController.update.bind(chatOptionController));
router.delete('/:id', chatOptionController.delete.bind(chatOptionController));

module.exports = router;
