const mongoose = require('mongoose');
const axios = require('axios');
const { XMLParser } = require('fast-xml-parser');
const Document = require('../models/Document'); 

// A reliable public URL for a small Wiki abstract/stub file or a fallback mock
const WIKI_STUB_URL = 'https://raw.githubusercontent.com/elastic/examples/master/Common%20Data%20Formats/wikipedia/wikipedia_el_abstracts.xml';

async function seedDatabase() {
  try {
    // 1. Check if the collection already contains data
    const count = await Document.countDocuments();
    if (count > 0) {
      console.log(`Database already contains ${count} documents. Skipping seeding step.`);
      return;
    }

    console.log('Fetching Wikipedia XML stub for data seeding...');
    let xmlData;
    try {
      const response = await axios.get(WIKI_STUB_URL);
      xmlData = response.data;
    } catch (err) {
      console.log('Failed to fetch remote XML stub, using fallback generation schema...');
      // Fallback tiny valid XML structure if the remote network request fails
      xmlData = `<feed><doc><title>Example Page</title><abstract>This is a sample wiki page description data payload.</abstract></doc></feed>`;
    }

    // 2. Parse XML
    const parser = new XMLParser();
    const jsonObj = parser.parse(xmlData);
    
    // Normalize extracted data array
    let rawDocs = jsonObj.feed?.doc || jsonObj.doc || [];
    if (!Array.isArray(rawDocs)) rawDocs = [rawDocs];

    console.log('Generating 10,000 localized wiki entries...');
    const documentsToInsert = [];
    const validUserIds = [new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId()];

    for (let i = 0; i < 10000; i++) {
      const baseDoc = rawDocs[i % rawDocs.length];
      const title = `${baseDoc.title || 'Wiki Entry'} Part ${i}`;
      const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      const content = baseDoc.abstract || 'Production grade text content outlining relevant historical context data details.';
      
      const isOldSchema = Math.random() < 0.10; // ~10% probability condition

      const docPayload = {
        title,
        slug,
        content,
        currentVersion: 1,
        revisions: [],
        schemaVersion: isOldSchema ? 1 : 2
      };

      if (isOldSchema) {
        // Old Schema Style: plain author string field
        docPayload.author = "Legacy Author Name";
        docPayload.lastUpdatedBy = new mongoose.Types.ObjectId(); // dummy fallback id to satisfy schema type
      } else {
        // Modern Schema Style: Proper object structural link
        docPayload.lastUpdatedBy = validUserIds[i % validUserIds.length];
      }

      documentsToInsert.push(docPayload);
    }

    // 3. Perform Bulk Insert for speed optimization
    console.log('Executing database bulk write...');
    await Document.insertMany(documentsToInsert, { ordered: false });
    console.log('Database successfully seeded with 10,000 documents!');

    // 4. Force explicit verification/creation of indexes
    console.log('Building search database indexes...');
    await Document.syncIndexes();
    console.log('Indexes synced successfully.');

  } catch (error) {
    console.error('Error executing seed database sequence:', error);
  }
}

module.exports = seedDatabase;