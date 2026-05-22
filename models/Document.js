const mongoose = require('mongoose');

// ==========================================
// 1. Revision History Array Sub-Schema
// ==========================================
const HistoricalRevisionSchema = new mongoose.Schema({
  version: { type: Number, required: true },
  title: { type: String, required: true },
  content: { type: String, required: true },
  updatedAt: { type: Date, default: Date.now }
}, { _id: false });

// ==========================================
// 2. Core Document Schema Definition
// ==========================================
const DocumentSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true },
  content: { type: String, required: true },
  tags: [{ type: String }],
  
  // High-performance OCC version counter tracking
  version: { type: Number, default: 1 }, 
  revision_history: [HistoricalRevisionSchema],
  
  schemaVersion: { type: Number, default: 2 },

  // 🎯 Contract Compliant Metadata Tracking Block
  metadata: {
    author: {
      id: { type: mongoose.Schema.Types.ObjectId, default: null },
      name: { type: String, default: "System Seeder" },
      email: { type: String, default: null }
    },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
  }
}, { 
  versionKey: false, // Disables Mongoose's internal __v field to keep database output clean
  strict: true       // Restricts accidental unstructured field insertion
});

// ==========================================
// 3. High-Performance Index Mappings
// ==========================================
// Enforces fast slug lookup routing constraints
DocumentSchema.index({ slug: 1 }, { unique: true });

// Registers compound text parameters for Phase 4 Search Engine execution
DocumentSchema.index({ title: 'text', content: 'text' });

module.exports = mongoose.model('Document', DocumentSchema);