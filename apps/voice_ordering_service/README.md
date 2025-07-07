# Voice Ordering Service

A simple API service for processing voice orders using AI and validating against a database menu.

## API Endpoint

**POST /voice-order**

### Request
```json
{
  "input": "I want something spicy",
  "franchise_id": 1
}
```

### Response
```json
{
  "items": [101, 203],
  "confirmation": "I've selected the Spicy Chicken Sandwich and Hot Wings for you!"
}
```

## Environment Variables

- `GEMINI_API_KEY` - Google AI API key
- `DATABASE_URL` - PostgreSQL connection string
- `PORT` - Server port (default: 3005)

## Railway Deployment

This service is configured for Railway deployment with:
- Health check endpoint at `/`
- Automatic dependency installation
- Environment variable configuration

## Usage

1. Set environment variables
2. Install dependencies: `npm install`
3. Start service: `npm start`
4. Test with POST request to `/voice-order`