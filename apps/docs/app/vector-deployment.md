# 🚀 **Vector ML System Deployment Guide (STAGING ONLY)**
## **64-Dimensional Food Recommendation System**

> **⚠️ STAGING ENVIRONMENT ONLY**: This guide is for staging deployment only. Production environment support has been discontinued.

---

## 🎯 **System Overview**

Transform your food recommendation system with:
- **64-dimensional taste vectors** (molecular, semantic, contextual, meta)
- **Sub-200ms response times** via Upstash Redis caching
- **Real-time vector learning** with PostgreSQL functions
- **Phone number user identification** with automatic profiling
- **99%+ cache hit rates** after warmup period
- **STAGING ENVIRONMENT ONLY** - no production deployment

---

## 📋 **1. Prerequisites (STAGING)**

### **Services Required**
- **Supabase**: PostgreSQL with pgvector (free tier)
- **Upstash Redis**: Vector caching (free tier)
- **Railway**: API hosting (starter plan $5/month)
- **USDA API**: Ingredient data (free DEMO_KEY)

### **Environment Setup**
```bash
# Install Railway CLI
npm install -g @railway/cli

# Login and initialize
railway login
railway link
```

### **Environment Variables (STAGING ONLY)**
```bash
railway variables set SUPABASE_URL=https://your-staging-project.supabase.co
railway variables set SUPABASE_KEY=your-staging-anon-key
railway variables set UPSTASH_REDIS_REST_URL=https://your-endpoint.upstash.io
railway variables set UPSTASH_REDIS_REST_TOKEN=your-token
railway variables set UPSTASH_REDIS_URL=redis://default:password@host:port
railway variables set USDA_API_KEY=DEMO_KEY
railway variables set ENVIRONMENT=staging
railway variables set DATABASE_SCHEMA=staging
railway variables set VECTOR_DIMENSIONS=64
railway variables set PORT=8000
```

### **Deploy to Staging**
```bash
# Deploy to Railway staging environment
railway up --environment staging

# Monitor deployment
railway logs

# Get deployment URL
railway domain
```

---

## 🔗 **2. Integration Code (STAGING)**

### **Staging System Files**
Your staging vector system files:
- `apps/python_ml_api/ml/vector_database_adapter.py` - Database operations (staging schema)
- `apps/python_ml_api/ml/upstash_redis_cache.py` - Redis caching system
- `apps/python_ml_api/staging_vector_schema.sql` - Staging database schema

### **Example Usage (Staging)**
```python
from ml.vector_database_adapter import vector_db
from ml.upstash_redis_cache import upstash_cache

# Get user recommendations from staging
recommendations = await vector_db.get_vector_recommendations(
    user_vector=user_vector,
    limit=10,
    context="dinner"
)

# Record interaction in staging
await vector_db.record_interaction(
    user_id="phone_5551234567",
    item_id=123,
    interaction_type="like",
    context="dinner"
)
```

---

## 🎯 **3. Staging Deployment Strategy**

### **Single Environment Deployment**
1. Deploy complete staging system
2. Test all functionality thoroughly
3. Validate performance and accuracy
4. Use for development and testing only

### **No Production Migration**
- **Production environment support removed**
- **All development happens in staging**
- **No production deployment planned**

---

## 📈 **4. Performance Monitoring (STAGING)**

### **Key Metrics**
```python
# Get staging system statistics
stats = await vector_db.get_system_stats()
cache_stats = await upstash_cache.get_cache_stats()

print(f"Total users in staging: {stats['total_users']}")
print(f"Cache hit rate: {cache_stats.get('cache_hit_rate', 0)}")
print(f"Vector dimensions: {stats['vector_dimensions']}")
```

### **Staging Performance Targets**
- **Response Time**: <200ms (95th percentile)
- **Cache Hit Rate**: >90% after warmup
- **Memory Usage**: <10MB Redis, <100MB Railway
- **API Usage**: <50 USDA calls/day

---

## 💰 **5. Cost Structure (STAGING ONLY)**

| Service | Plan | Monthly Cost |
|---------|------|--------------|
| Railway | Starter | $5 |
| Upstash Redis | Free Tier | $0 |
| Supabase | Free Tier | $0 |
| **Total Staging Cost** | | **$5/month** |

### **No Production Scaling**
- **Staging only**: $5/month (current and permanent)
- **No production environment**
- **No scaling costs planned**

---

## 🔧 **6. Staging Features**

### **Collaborative Filtering (Staging)**
```sql
-- Find users with similar taste vectors in staging
SELECT * FROM staging.get_vector_recommendations('phone_5551234567', 10, 'dinner');
```

### **Real-time Learning (Staging)**
```sql
-- Vector automatically updates in staging after each interaction
SELECT staging.update_user_vector_from_interaction(
    'phone_5551234567', 
    123, 
    'like', 
    1, 
    'dinner'
);
```

### **Context-Aware Recommendations (Staging)**
```python
# Include context for staging recommendations
recommendations = await vector_db.get_vector_recommendations(
    user_vector=user_vector,
    context="dinner",
    limit=10,
    personality="health_conscious"
)
```

---

## ✅ **7. Staging Deployment Checklist**

### **Pre-Deployment**
- [ ] Supabase staging project created
- [ ] pgvector extension enabled
- [ ] Staging vector schema applied
- [ ] Upstash Redis database created (staging)
- [ ] Railway project initialized
- [ ] Staging environment variables configured

### **Deployment**
- [ ] Requirements.txt updated
- [ ] Vector database adapter integrated (staging schema)
- [ ] Upstash Redis cache integrated
- [ ] Health checks working
- [ ] Railway staging deployment successful

### **Post-Deployment**
- [ ] Performance monitoring active
- [ ] Cache warming completed
- [ ] User interactions flowing to staging
- [ ] Vector learning operational in staging
- [ ] Cost monitoring setup

---

## 🚨 **Troubleshooting (STAGING)**

### **Common Staging Issues**

**pgvector not found**
```sql
-- Enable extension manually in staging
CREATE EXTENSION IF NOT EXISTS vector;
```

**Upstash Redis connection failed**
```bash
# Verify Upstash URLs are correct
railway variables set UPSTASH_REDIS_REST_URL=https://your-endpoint.upstash.io
railway variables set UPSTASH_REDIS_REST_TOKEN=your-token
```

**Memory issues**
```bash
# Increase Railway memory limit for staging
railway variables set RAILWAY_MEMORY_LIMIT=2048
```

**Slow vector operations**
```sql
-- Check if staging indexes exist
\d+ staging.user_taste_vectors
-- Should show ivfflat indexes
```

**Wrong schema**
```bash
# Ensure staging schema is set
railway variables set DATABASE_SCHEMA=staging
```

---

## 🎉 **You're Ready for Staging Deployment!**

### **🚀 Staging API Endpoints**
```bash
# Health check
GET https://your-staging-app.railway.app/health

# Get recommendations
POST https://your-staging-app.railway.app/recommendations
{
  "phone_number": "5551234567",
  "context": "dinner",
  "limit": 10
}

# Record interaction
POST https://your-staging-app.railway.app/interaction
{
  "phone_number": "5551234567",
  "item_id": 123,
  "interaction_type": "like"
}
```

### **📊 Expected Staging Performance**
- ✅ **Sub-200ms responses** with caching
- ✅ **64-dimensional vectors** working
- ✅ **Phone number identification** active
- ✅ **Real-time vector learning** functional
- ✅ **99%+ cache hit rates** after warmup
- ✅ **Staging environment ready** for testing

### **🚨 Important Reminder**
**This deployment is for STAGING ONLY.** Production environment support has been completely removed from the system. All development, testing, and validation should be done in this staging environment.

**🎯 Your 64-dimensional food recommendation STAGING system is ready to deploy!** 