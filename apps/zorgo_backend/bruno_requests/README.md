# Python ML API & Vector Worker Testing Suite

## 🎯 Focus: Complete ML System Validation

This Bruno collection provides comprehensive testing for:
- **Python ML API** (all endpoints)
- **Vector Worker** (background processing)
- **Database Integration** (staging schema)

## 🚀 Quick Start

### Prerequisites
1. **Bruno API Client** - Download from [bruno.sh](https://www.usebruno.com/)
2. **Python ML API** running locally

### 🖥️ Local Development Setup

```bash
# Start Python ML API (Port 8000)
cd apps/python_ml_api
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### 🌍 Environment Configuration

| Environment | Python ML API | Database | Use Case |
|-------------|---------------|----------|----------|
| **local** | localhost:8000 | localhost:5432 | Local development |
| **development** | Railway production | Production DB | Integration testing |
| **staging** | Railway staging | Staging DB | Pre-production |
| **production** | zorgotech.com | Production DB | Production testing |

## 📁 Test Categories

### 🧠 Python ML API Tests (25+ endpoints)
- **Health & Info** - System status and API information
- **V1 Endpoints** - Legacy customer, interactions, and ML endpoints
- **V2 Unified** - Dual-ML system with molecular flavor analysis
- **V2 Phone** - Phone-number based workflows for kiosk integration

### ⚡ Vector Worker Tests
- **Database Schema** - Verify all required tables exist
- **Vector Generation** - Execute background vector processing
- **Queue Management** - Check vector generation queues

### 🔄 Integration Tests
- **Full ML Pipeline** - End-to-end user journey testing
- **ML Data Pipeline** - Swipe data → interactions → vectors

## 🎯 Key Testing Features

### ✅ Database Validation
- Tests verify data persistence in `staging` schema
- User creation and lookup validation
- Interaction recording verification
- Vector generation queue management

### 🔍 ML-Specific Validation
- Dual-ML system (ingredient + molecular)
- Taste personality clustering
- Recommendation scoring validation
- Vector generation verification

### 📊 Performance Testing
- Response time assertions
- Database query optimization
- Background processing validation

## 🚀 Running Tests

### Sequential Test Flow
1. **Health Checks** - Verify all systems operational
2. **User Management** - Create/lookup test users
3. **Interaction Recording** - Store user preferences
4. **Vector Generation** - Process background tasks
5. **Recommendations** - Generate ML predictions
6. **Integration Validation** - End-to-end pipeline

### Environment Setup
1. Open Bruno
2. Load collection from `apps/zorgo_backend/bruno_requests/`
3. Select environment (`local` for development)
4. Run tests in sequence or individually

### Test Data
- **Phone Number**: `1234567890` (test user)
- **Franchise ID**: `1` (test franchise)
- **Item IDs**: `1, 2, 3` (test menu items)

## 🔧 ML System Troubleshooting

### Python ML API Issues
```bash
# Check ML API health
curl http://localhost:8000/health

# Verify database connection
curl http://localhost:8000/api/v2/unified-ml/health
```

### Vector Worker Issues
```bash
# Run vector worker manually
cd apps
python -m vector_worker.main --limit 10

# Check vector generation queue
psql -d zorgo_db -c "SELECT COUNT(*) FROM staging.vector_generation_queue;"
```

### Database Schema Issues
- Ensure all `staging.*` tables exist
- Verify vector extension installed: `CREATE EXTENSION IF NOT EXISTS vector;`
- Check table permissions for worker processes

## 📈 Expected ML Results

### Health Check
```json
{
  "status": "healthy",
  "message": "Unified Dual-ML API is running!",
  "features_active": ["ingredient_ml", "chemical_ml", "personality_clustering"],
  "real_molecular_flavor_ml_active": true
}
```

### Dual-ML Recommendations
```json
{
  "recommendations": [
    {
      "item_id": 123,
      "final_score": 0.95,
      "ingredient_score": 0.9,
      "molecular_score": 0.85,
      "validation": "dual",
      "molecular_profile": true
    }
  ],
  "active_personality": {
    "name": "Spicy Food Lover",
    "confidence": 0.8
  }
}
```

### Vector Worker Output
```
✅ Vector database adapter initialized
🧬 Processing 15 vector generation tasks
📊 Generated vectors for 10 items, 5 users
```

## 🎯 Test Coverage

- ✅ **25+ ML API Endpoints**
- ✅ **Vector Worker Processing**
- ✅ **Database Schema Validation**
- ✅ **Dual-ML System Testing**
- ✅ **Performance Validation**
- ✅ **Integration Workflows**

Complete validation for production-ready ML system! 🧠⚡