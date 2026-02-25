const express = require('express');
const router = express.Router();
const actionCategoryController = require('../controllers/ActionCategoryController');

router.get('/', actionCategoryController.getAll.bind(actionCategoryController));
router.get('/:id', actionCategoryController.getById.bind(actionCategoryController));
router.post('/', actionCategoryController.create.bind(actionCategoryController));
router.put('/:id', actionCategoryController.update.bind(actionCategoryController));
router.delete('/:id', actionCategoryController.delete.bind(actionCategoryController));

// Nested Actions
router.get('/:actionCategoryId/actions', actionCategoryController.listActions.bind(actionCategoryController));
router.post('/:actionCategoryId/actions', actionCategoryController.createAction.bind(actionCategoryController));
router.put('/:actionCategoryId/actions/:actionId', actionCategoryController.updateAction.bind(actionCategoryController));
router.patch('/:actionCategoryId/actions/:actionId', actionCategoryController.updateAction.bind(actionCategoryController));
router.delete('/:actionCategoryId/actions/:actionId', actionCategoryController.deleteAction.bind(actionCategoryController));

// Activities
router.get('/:actionCategoryId/activities', actionCategoryController.listActivities.bind(actionCategoryController));
router.post('/:actionCategoryId/activities', actionCategoryController.createActivity.bind(actionCategoryController));

module.exports = router;
