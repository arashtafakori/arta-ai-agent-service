const express = require('express');
const router = express.Router();
const constraintsController = require('../controllers/ConstraintsController');

router.get('/', constraintsController.get.bind(constraintsController));

module.exports = router;
