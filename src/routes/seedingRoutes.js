const express = require('express');
const router = express.Router();
const seedingController = require('../controllers/SeedingController');

router.post('/seed', seedingController.seed);

module.exports = router;
