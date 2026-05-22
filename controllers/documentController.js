const Document = require('../models/Document');
const mongoose = require('mongoose');

// ==========================================================
// 1. POST /api/documents - Create Document
// ==========================================================
exports.createDocument = async (req, res) => {
  try {
    const { title, content, tags, authorName, authorEmail } = req.body;

    if (!title || !content || !authorName || !authorEmail) {
      return res.status(400).json({ 
        success: false, 
        message: 'Missing fields. title, content, authorName, and authorEmail are all strictly required.' 
      });
    }

    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    const existingDoc = await Document.findOne({ slug });
    if (existingDoc) {
      return res.status(409).json({ success: false, message: 'A document with a similar title/slug already exists.' });
    }

    const newDoc = new Document({
      title,
      slug,
      content,
      tags: tags || [],
      version: 1, 
      schemaVersion: 2,
      metadata: {
        author: {
          id: new mongoose.Types.ObjectId(), 
          name: authorName,
          email: authorEmail
        },
        createdAt: new Date(),
        updatedAt: new Date()
      },
      revision_history: []
    });

    await newDoc.save();
    return res.status(201).json({ success: true, data: newDoc });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
};

// ==========================================================
// 2. GET /api/documents/:slug - Read Document by Slug (With Lazy Migration)
// ==========================================================
exports.getDocumentBySlug = async (req, res) => {
  try {
    const { slug } = req.params;
    const doc = await Document.findOne({ slug });

    if (!doc) {
      return res.status(404).json({ success: false, message: 'Document not found.' });
    }

    // Convert document to a plain JavaScript object so we can modify its keys safely for the client
    let responseData = doc.toObject();

    // Check if metadata.author is a string (legacy structure format)
    if (doc.metadata && typeof doc.metadata.author === 'string') {
      console.log(`[Lazy Migration] Upgrading stale author schema for slug: ${slug}`);
      const legacyAuthorString = doc.metadata.author;
      
      const updatedAuthorObject = {
        id: null,
        name: legacyAuthorString,
        email: null
      };

      // 1. Update the local response layout data to display instantly to the client request
      responseData.metadata = {
        ...responseData.metadata,
        author: updatedAuthorObject
      };
      responseData.schemaVersion = 2;

      // 2. Update the Mongoose document instance state to save back to the collection storage pool
      doc.metadata = {
        ...doc.metadata,
        author: updatedAuthorObject
      };
      doc.schemaVersion = 2;
      
      // 🎯 CRITICAL: Tell Mongoose that the unstructured Mixed object was modified
      doc.markModified('metadata');
      
      // Save changes asynchronously to persist the upgraded shape to MongoDB
      await doc.save();
    }

    return res.status(200).json({ success: true, data: responseData });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
};

// ==========================================================
// 3. PUT /api/documents/:slug - Atomic OCC Update
// ==========================================================
exports.updateDocumentBySlug = async (req, res) => {
  try {
    const { slug } = req.params;
    const { title, content, tags, version: expectedVersionFromClient } = req.body;

    if (expectedVersionFromClient === undefined) {
      return res.status(400).json({ success: false, message: 'Current document version parameter is required.' });
    }

    const currentDocState = await Document.findOne({ slug });
    if (!currentDocState) {
      return res.status(404).json({ success: false, message: 'Document target does not exist.' });
    }

    const historicalSnapshot = {
      version: currentDocState.version,
      title: currentDocState.title,
      content: currentDocState.content,
      updatedAt: currentDocState.updatedAt || new Date()
    };

    const updatedDoc = await Document.findOneAndUpdate(
      { slug, version: Number(expectedVersionFromClient) }, 
      {
        $set: {
          title: title || currentDocState.title,
          content: content || currentDocState.content,
          tags: tags || currentDocState.tags,
          'metadata.updatedAt': new Date() 
        },
        $inc: { version: 1 }, 
        $push: {
          revision_history: {
            $each: [historicalSnapshot],
            $slice: -20 
          }
        }
      },
      { new: true } 
    );

    if (updatedDoc) {
      return res.status(200).json({
        success: true,
        message: 'Document saved successfully without conflicts.',
        data: updatedDoc
      });
    }

    console.log(`[OCC Conflict] Stale version target challenge caught on resource slug: ${slug}`);
    const actualLatestDoc = await Document.findOne({ slug });

    return res.status(409).json({
      success: false,
      error: 'Version Conflict Detected',
      message: 'This document has been updated by another user while you were editing. Please refresh and evaluate modifications.',
      currentDatabaseState: actualLatestDoc
    });

  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
};

// ==========================================================
// 4. DELETE /api/documents/:slug - Delete Document
// ==========================================================
exports.deleteDocument = async (req, res) => {
  try {
    const { slug } = req.params;
    const deletedDoc = await Document.findOneAndDelete({ slug });

    if (!deletedDoc) {
      return res.status(404).json({ success: false, message: 'Document not found or already deleted.' });
    }

    return res.status(200).json({ success: true, message: 'Document deleted successfully.', data: deletedDoc });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
};

// ==========================================================
// 5. GET /api/documents/search - Full-Text Search with Tag Filters
// ==========================================================
exports.searchDocuments = async (req, res) => {
  try {
    const { q, tags } = req.query;

    if (!q) {
      return res.status(400).json({ success: false, message: 'Search query parameter "q" is required.' });
    }

    const searchQuery = {
      $text: { $search: q }
    };

    if (tags) {
      const tagsArray = tags.split(',').map(tag => tag.trim());
      searchQuery.tags = { $all: tagsArray };
    }

    const results = await Document.find(
      searchQuery,
      { 
        title: 1, 
        slug: 1, 
        content: 1, 
        tags: 1, 
        version: 1, 
        score: { $meta: 'textScore' } 
      }
    )
    .sort({ score: { $meta: 'textScore' } })
    .limit(50)
    .lean(); 

    const sanitizedResults = results.map(doc => ({
      _id: doc._id,
      title: doc.title || '',
      slug: doc.slug || '',
      content: doc.content || '',
      tags: doc.tags || [],
      version: doc.version || 1,
      score: doc.score || 0 
    }));

    return res.status(200).json({
      success: true,
      count: sanitizedResults.length,
      data: sanitizedResults
    });

  } catch (error) {
    console.error('[Search Route Error]:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

// ==========================================================
// 6. GET /api/analytics/most-edited - Top 10 Active Pages
// ==========================================================
exports.getMostEditedDocuments = async (req, res) => {
  try {
    const topEdited = await Document.aggregate([
      {
        $project: {
          title: 1,
          slug: 1,
          editCount: {
            $cond: {
              if: { $isArray: "$revision_history" },
              then: { $size: "$revision_history" },
              else: 0
            }
          }
        }
      },
      { $sort: { editCount: -1 } },
      { $limit: 10 }
    ]);

    return res.status(200).json({
      success: true,
      data: topEdited
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
};

// ==========================================================
// 7. GET /api/analytics/tag-cooccurrence - Tag Pairing Matrix
// ==========================================================
exports.getTagCooccurrence = async (req, res) => {
  try {
    const cooccurrenceMatrix = await Document.aggregate([
      // Stage 1: Filter entries containing at least 2 elements
      { $match: { "tags.1": { $exists: true } } },

      // Stage 2: De-normalize tags sequence array
      { $unwind: "$tags" },

      // Stage 3: Collect sets to guarantee deduplicated inputs
      {
        $group: {
          _id: "$_id",
          uniqueTags: { $addToSet: "$tags" }
        }
      },

      // Stage 4: Unwind the standardized set elements
      { $unwind: "$uniqueTags" },

      // Stage 5: Map local join key descriptor field references
      {
        $project: {
          docId: "$_id",
          tag1: "$uniqueTags"
        }
      },

      // Stage 6: Dynamically find collection name to avoid cross-environment lookups dropping out
      {
        $lookup: {
          from: Document.collection.name,
          localField: "docId",
          foreignField: "_id",
          as: "originalDoc"
        }
      },
      { $unwind: "$originalDoc" },
      { $unwind: "$originalDoc.tags" },

      // Stage 7: Filter duplicates and force alphabetical sorting order matrix mapping
      {
        $match: {
          $expr: { $lt: ["$tag1", "$originalDoc.tags"] }
        }
      },

      // Stage 8: Aggregate combinations tracking collision iterations
      {
        $group: {
          _id: {
            tagA: "$tag1",
            tagB: "$originalDoc.tags"
          },
          count: { $sum: 1 }
        }
      },

      // Stage 9: Apply descending occurrence sorting values
      { $sort: { count: -1 } },
      { $limit: 30 },

      // Stage 10: Shape payload mapping layout precisely to the evaluation interface requirements
      {
        $project: {
          _id: 0,
          tags: ["$_id.tagA", "$_id.tagB"],
          count: "$count"
        }
      }
    ]);

    return res.status(200).json({ success: true, data: cooccurrenceMatrix });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
};