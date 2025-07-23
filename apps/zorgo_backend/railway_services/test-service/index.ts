import express from 'express';
import cors from 'cors';

const app = express();
const PORT = parseInt(process.env.PORT || '3000', 10);

// Middleware
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy',
    service: 'test-service',
    timestamp: new Date().toISOString()
  });
});

// GET endpoint
app.get('/', (req, res) => {
  console.log(`[${new Date().toISOString()}] --- test-service GET handler HIT ---`);
  
  res.status(200).json({
    message: "Hello from GET Test Service (Railway Express App)!",
    timestamp: new Date().toISOString(),
    method: req.method,
    url: req.url,
    queryParameters: req.query,
  });
});

// POST endpoint
app.post('/', (req, res) => {
  console.log(`[${new Date().toISOString()}] --- test-service POST handler HIT ---`);
  
  res.status(201).json({
    message: "Hello from POST Test Service (Railway Express App)!",
    dataReceived: req.body,
    timestamp: new Date().toISOString(),
    method: req.method,
    url: req.url,
  });
});

// Handle 404
app.use('*', (req, res) => {
  res.status(404).json({
    error: "Route not found",
    service: "test-service",
    path: req.path,
    method: req.method
  });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Test Service running on port ${PORT}`);
  console.log(`📋 Health check: http://localhost:${PORT}/health`);
}); 