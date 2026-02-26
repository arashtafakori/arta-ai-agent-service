const express = require('express');
const path = require('path');
const fs = require('fs');
const router = express.Router();
const GenericController = require('../controllers/GenericController');
const AiProvider = require('../models/AiProvider');

const controller = new GenericController(AiProvider);

// provider-types must be before /:id so "provider-types" is not treated as an id
router.get('/provider-types', (req, res) => {
  try {
    const servicesPath = path.join(__dirname, '../../public/assets/ai-provider-services.json');
    const data = JSON.parse(fs.readFileSync(servicesPath, 'utf8'));
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load provider types', message: err.message });
  }
});

router.get('/', controller.getAll.bind(controller));
router.get('/:id', controller.getById.bind(controller));
router.post('/', controller.create.bind(controller));
router.put('/:id', controller.update.bind(controller));
router.delete('/:id', controller.delete.bind(controller));

module.exports = router;
