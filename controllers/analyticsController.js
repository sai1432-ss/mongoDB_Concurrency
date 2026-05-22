const Document = require('../models/Document');

// ==========================================================
// 1. GET /api/analytics/most-edited - Top 10 Active Pages
// ==========================================================
exports.getMostEditedDocuments = async (req, res) => {
  try {
    const topDocuments = await Document.aggregate([
      // Stage 1: Project key fields and calculate the size of the array
      {
        $project: {
          title: 1,
          slug: 1,
          version: 1,
          revisionCount: { $size: { $ifNull: ["$revision_history", []] } }
        }
      },
      // Stage 2: Sort by revision count in descending order
      { $sort: { revisionCount: -1 } },
      // Stage 3: Limit output to top 10 documents
      { $limit: 10 }
    ]);

    return res.status(200).json({ success: true, data: topDocuments });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
};

// ==========================================================
// 2. GET /api/analytics/tag-cooccurrence - Tag Pairing Matrix
// ==========================================================
exports.getTagCooccurrence = async (req, res) => {
  try {
    const cooccurrenceMatrix = await Document.aggregate([
      // Stage 1: Ensure documents have at least 2 tags to build combinations
      { $match: { "tags.1": { $exists: true } } },

      // Stage 2: First unwind de-normalizes the tags array into individual records
      { $unwind: "$tags" },

      // Stage 3: Group by document ID to generate an array of unique tag elements
      // (This standardizes the inputs for generating clean pairs)
      {
        $group: {
          _id: "$_id",
          uniqueTags: { $addToSet: "$tags" }
        }
      },

      // Stage 4: Second unwind opens the tag array again to cross-reference combinations
      { $unwind: "$uniqueTags" },

      // Stage 5: Project combinations into ordered pairing descriptors
      // Projecting a field where tag1 < tag2 avoids double counting pairs like [A,B] and [B,A]
      {
        $project: {
          docId: "$_id",
          tag1: "$uniqueTags",
          // Keep a reference to the original document tags matrix to compare values
          allTags: "$uniqueTags" 
        }
      },

      // Re-link with the original document state to cross-join items efficiently
      {
        $lookup: {
          from: "documents",
          localField: "docId",
          foreignField: "_id",
          as: "originalDoc"
        }
      },
      { $unwind: "$originalDoc" },
      { $unwind: "$originalDoc.tags" },

      // Filter out duplicate identical pairings (e.g., tag matching itself)
      // and ensure alphabetical sorting constraint to keep pairs unique
      {
        $match: {
          $expr: { $lt: ["$tag1", "$originalDoc.tags"] }
        }
      },

      // Stage 6: Group by the unique tag pairs and increment the intersection occurrences
      {
        $group: {
          _id: {
            tagA: "$tag1",
            tagB: "$originalDoc.tags"
          },
          count: { $sum: 1 }
        }
      },

      // Stage 7: Sort by most frequently co-occurring tag pairs
      { $sort: { count: -1 } },

      // Stage 8: Limit response list for performance
      { $limit: 30 },

      // Stage 9: Reshape output for clean readability
      {
        $project: {
          _id: 0,
          pair: ["$_id.tagA", "$_id.tagB"],
          frequency: "$count"
        }
      }
    ]);

    return res.status(200).json({ success: true, data: cooccurrenceMatrix });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
};