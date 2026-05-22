const mongoose = require('mongoose');
const Document = require('../models/Document');
require('dotenv').config({ path: '../.env' }); // Adjust path to root env file

const BATCH_SIZE = 1000;
// Use container fallback database URI if local environment is blank
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/wiki_db';

async function runBackgroundMigration() {
  try {
    console.log('Connecting to database for background migration worker...');
    await mongoose.connect(MONGO_URI);
    console.log('Connected safely.');

    let processedCount = 0;
    let hasMoreRecords = true;

    while (hasMoreRecords) {
      // 1. Fetch a batch of documents where metadata.author is a string type
      const legacyBatch = await Document.find({
        'metadata.author': { $type: 'string' }
      })
      .limit(BATCH_SIZE)
      .select('_id metadata');

      if (legacyBatch.length === 0) {
        console.log('No more legacy author schemas detected. Migration task finished successfully!');
        hasMoreRecords = false;
        break;
      }

      console.log(`Processing a batch of ${legacyBatch.length} legacy entries...`);
      const bulkOperations = [];

      // 2. Loop through the batch to build the update statements
      for (const doc of legacyBatch) {
        const authorString = doc.metadata.author;

        bulkOperations.push({
          updateOne: {
            filter: { _id: doc._id },
            update: {
              $set: {
                'metadata.author': { id: null, name: authorString, email: null },
                schemaVersion: 2
              }
            }
          }
        });
      }

      // 3. Fire high-performance bulkWrite query to MongoDB
      if (bulkOperations.length > 0) {
        const result = await Document.bulkWrite(bulkOperations);
        processedCount += result.modifiedCount;
        console.log(`[Batch Progress] Successfully migrated ${processedCount} total documents so far...`);
      }
    }

    console.log(`\n🏁 Migration completed. Total records structurally modernized: ${processedCount}`);
    process.exit(0);

  } catch (error) {
    console.error('Fatal failure running background schema migration worker:', error);
    process.exit(1);
  }
}

runBackgroundMigration();