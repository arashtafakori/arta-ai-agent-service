const express = require('express');
const router = express.Router();
const GenericController = require('../controllers/GenericController');
const AiProvider = require('../models/AiProvider');

const controller = new GenericController(AiProvider);

router.get('/', controller.getAll.bind(controller));
router.get('/:id', controller.getById.bind(controller));
router.post('/', controller.create.bind(controller));
router.put('/:id', controller.update.bind(controller));
router.delete('/:id', controller.delete.bind(controller));

module.exports = router;
