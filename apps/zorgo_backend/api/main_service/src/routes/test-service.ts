import express from 'express';

const router = express.Router();

// Health check for this specific route
router.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy',
    service: 'test-service',
    timestamp: new Date().toISOString()
  });
});

// GET endpoint
router.get('/', (req, res) => {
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
router.post('/', (req, res) => {
  console.log(`[${new Date().toISOString()}] --- test-service POST handler HIT ---`);
  
  res.status(201).json({
    message: "Hello from POST Test Service (Railway Express App)!",
    dataReceived: req.body,
    timestamp: new Date().toISOString(),
    method: req.method,
    url: req.url,
  });
});

export default router;