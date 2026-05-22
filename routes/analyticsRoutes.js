const express = require('express');
const router = express.Router();
const analyticsController = require('../controllers/analyticsController');

// Define specific operational analytics routing maps
router.get('/most-edited', analyticsController.getMostEditedDocuments);
router.get('/tag-cooccurrence', analyticsController.getTagCooccurrence);

module.exports = router;