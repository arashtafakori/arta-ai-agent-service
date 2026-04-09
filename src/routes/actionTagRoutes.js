const express = require('express');
const router = express.Router();
const actionTagController = require('../controllers/ActionTagController');

router.get('/', actionTagController.list.bind(actionTagController));
router.get('/search', actionTagController.search.bind(actionTagController));
router.get('/:id', actionTagController.getById.bind(actionTagController));
router.post('/', actionTagController.create.bind(actionTagController));
router.put('/:id', actionTagController.update.bind(actionTagController));
router.delete('/:id', actionTagController.delete.bind(actionTagController));

module.exports = router;
