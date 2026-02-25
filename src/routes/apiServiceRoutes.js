const express = require('express');
const router = express.Router({ mergeParams: true });
const apiServiceController = require('../controllers/ApiServiceController');
const apiEndpointController = require('../controllers/ApiEndpointController');

// API Services
router.get('/', apiServiceController.getByAction.bind(apiServiceController));
router.post('/', apiServiceController.create.bind(apiServiceController));
router.put('/:id', apiServiceController.update.bind(apiServiceController));
router.delete('/:id', apiServiceController.delete.bind(apiServiceController));

module.exports = router;
