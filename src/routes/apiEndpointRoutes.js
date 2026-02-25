const express = require('express');
const router = express.Router({ mergeParams: true });
const apiEndpointController = require('../controllers/ApiEndpointController');

router.get('/', apiEndpointController.getByService.bind(apiEndpointController));
router.post('/', apiEndpointController.create.bind(apiEndpointController));
router.put('/:id', apiEndpointController.update.bind(apiEndpointController));
router.delete('/:id', apiEndpointController.delete.bind(apiEndpointController));

module.exports = router;
