const express = require('express');
const router = express.Router();
const actionActivitiesController = require('../controllers/ActionActivitiesController');

router.patch('/:id/setup', actionActivitiesController.updateSetup.bind(actionActivitiesController));
router.post('/:id/run', actionActivitiesController.run.bind(actionActivitiesController));
router.post('/:id/stop', actionActivitiesController.stop.bind(actionActivitiesController));
router.post('/:id/pause', actionActivitiesController.pause.bind(actionActivitiesController));
router.post('/:id/resume', actionActivitiesController.resume.bind(actionActivitiesController));
router.delete('/:id', actionActivitiesController.delete.bind(actionActivitiesController));

module.exports = router;
