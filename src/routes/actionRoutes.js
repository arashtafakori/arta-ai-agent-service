const express = require('express');
const router = express.Router();
const actionController = require('../controllers/ActionController');

router.get('/', actionController.listActions.bind(actionController));
router.get('/:id', actionController.getById.bind(actionController));
router.post('/', actionController.createAction.bind(actionController));
router.put('/:id', actionController.updateAction.bind(actionController));
router.patch('/:id', actionController.updateAction.bind(actionController));
router.delete('/:id', actionController.deleteAction.bind(actionController));

// Activities
router.get('/activities', actionController.listActivities.bind(actionController));
router.post('/activities', actionController.createActivity.bind(actionController));

module.exports = router;
