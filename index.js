require('dotenv').config();
const express = require('express');
const connectDB = require('./config/db');
const seedDatabase = require('./utils/seeder');
const documentRoutes = require('./routes/documentRoutes'); // Import routes
const analyticsRoutes = require('./routes/analyticsRoutes');
const documentController = require('./controllers/documentController');
const app = express();

// Crucial middleware to parse incoming JSON request bodies
app.use(express.json());
app.get('/api/analytics/most-edited', documentController.getMostEditedDocuments);


// Mount the document core API endpoints
app.use('/api/documents', documentRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/documents', documentRoutes);
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();
  await seedDatabase();

  app.listen(PORT, () => {
    console.log(`Server executing seamlessly on port ${PORT}`);
  });
};

startServer();