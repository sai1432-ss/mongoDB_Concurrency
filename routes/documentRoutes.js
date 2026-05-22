const express = require('express');
const router = express.Router();
const documentController = require('../controllers/documentController');

// 1. Search Route (MUST be placed at the top)
router.get('/search', documentController.searchDocuments);

// 2. Core CRUD Routes
router.post('/', documentController.createDocument);
router.get('/:slug', documentController.getDocumentBySlug);
router.put('/:slug', documentController.updateDocumentBySlug);
router.delete('/:slug', documentController.deleteDocument);

module.exports = router;