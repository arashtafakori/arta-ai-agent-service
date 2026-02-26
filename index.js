require('dotenv').config();
const express = require('express');
const path = require('path');
const mongoose = require('mongoose');
const cors = require('cors');
const morgan = require('morgan');
const { responseWrapper } = require('./src/middleware/response');
const errorHandler = require('./src/middleware/errorHandler');
const { authMiddleware } = require('./src/middleware/auth');
const seederService = require('./src/services/seederService');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));
app.use(responseWrapper);

// Static files (public assets: icons, etc.) - before auth so icons load without token
app.use(express.static(path.join(__dirname, 'public')));

// Public routes (no auth)
app.get('/health', (req, res) => {
  res.success({ status: 'UP' });
});

// MongoDB Connection
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/arta';
mongoose.connect(MONGODB_URI)
  .then(async () => {
    console.log('Connected to MongoDB');
    // Auto-seed on startup
    try {
      await seederService.seed();
      console.log('Auto-seeding completed');
    } catch (err) {
      console.error('Auto-seeding failed:', err.message);
    }
  })
  .catch(err => console.error('MongoDB connection error:', err));

// Protected routes (require JWT from arta-identity-service)
app.use(authMiddleware);

// Routes
app.use('/chat', require('./src/routes/compatibilityRoutes.js'));
app.use('/api/Chat', require('./src/routes/chatRoutes.js'));
app.use('/api/Chat/logs', require('./src/routes/chatMessageLogRoutes.js'));
app.use('/api/v1/chat-sessions', require('./src/routes/chatSessionRoutes.js'));
app.use('/api/v1/chat-options', require('./src/routes/chatOptionRoutes.js'));
app.use('/api/v1/conversation-profiles', require('./src/routes/conversationProfileRoutes.js'));
app.use('/api/v1/constraints', require('./src/routes/constraintsRoutes.js'));
app.use('/api/v1/ai-providers', require('./src/routes/aiProviderRoutes.js'));
app.use('/api/ActionCategory', require('./src/routes/actionCategoryRoutes.js'));
app.use('/api/ActionActivities', require('./src/routes/actionActivitiesRoutes.js'));
app.use('/api/Seeding', require('./src/routes/seedingRoutes.js'));
app.use('/api/actions/:actionId/api-services', require('./src/routes/apiServiceRoutes.js'));
app.use('/api/actions/:actionId/api-services/:apiServiceId/api-endpoints', require('./src/routes/apiEndpointRoutes.js'));

// Error Handling
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
