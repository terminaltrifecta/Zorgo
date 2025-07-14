# Railway Deployment Guide - STAGING ONLY

## Overview
This guide covers deploying the Zorgo backend to Railway's platform for **STAGING ENVIRONMENT ONLY**. Production environment support has been discontinued.

## Prerequisites
- Railway CLI installed
- Railway account
- Supabase project (staging)
- Environment variables configured for staging

## Staging Environment Setup

### 1. Install Railway CLI
```bash
npm install -g @railway/cli
```

### 2. Login and Link Project
```bash
railway login
railway link
```

### 3. Set Environment Variables (STAGING ONLY)
```bash
railway variables set DATABASE_URL=your_staging_supabase_connection_string
railway variables set JWT_SECRET=your_jwt_secret_key_here
railway variables set SUPABASE_URL=https://your-staging-project.supabase.co
railway variables set SUPABASE_ANON_KEY=your_staging_anon_key_here
railway variables set SUPABASE_SERVICE_ROLE_KEY=your_staging_service_role_key_here
railway variables set ENVIRONMENT=staging
railway variables set DATABASE_SCHEMA=staging
```

### 4. Deploy to Staging
```bash
railway up --environment staging
```

### 5. Monitor Deployment
```bash
railway logs --tail
```

## Configuration Files

### railway.toml (STAGING ONLY)
Make sure your `railway.toml` contains staging configuration only:

```toml
[build]
builder = "nixpacks"

[deploy]
healthcheckPath = "/"
healthcheckTimeout = 300
restartPolicyType = "ON_FAILURE"
restartPolicyMaxRetries = 3

[environments.staging]
[environments.staging.variables]
DATABASE_URL = "${{DATABASE_URL}}"
JWT_SECRET = "${{JWT_SECRET}}"
SUPABASE_URL = "${{SUPABASE_URL}}"
SUPABASE_ANON_KEY = "${{SUPABASE_ANON_KEY}}"
SUPABASE_SERVICE_ROLE_KEY = "${{SUPABASE_SERVICE_ROLE_KEY}}"
ENVIRONMENT = "staging"
DATABASE_SCHEMA = "staging"
```

## Health Check
After deployment, verify the staging service is running:
```bash
curl https://your-staging-app.railway.app/health
```

## Monitoring and Logs
```bash
# View staging logs
railway logs

# View specific service logs
railway logs --service=backend

# Follow logs in real-time
railway logs --tail
```

## Custom Domain (Staging)
To set up a custom domain for staging:
```bash
railway domain generate
```

## Database Migrations (Staging)
If you need to run migrations against the staging database:
```bash
railway run --environment staging npm run migrate
```

## Environment Management
Railway supports staging environments. Make sure all deployments target staging:
```bash
# Always specify staging environment
railway up --environment staging
railway logs --environment staging
```

## Troubleshooting

### Common Staging Issues

1. **Build Failures**
   - Check build logs: `railway logs --deployment-id=<id>`
   - Verify dependencies in `package.json`
   - Ensure build scripts are correct

2. **Environment Variables**
   - List current variables: `railway variables`
   - Update variables: `railway variables set KEY=value`
   - Verify staging schema is set: `DATABASE_SCHEMA=staging`

3. **Database Connection Issues**
   - Verify DATABASE_URL is correct for staging
   - Check Supabase connection string format
   - Ensure staging schema exists

4. **Service Won't Start**
   - Check service logs for startup errors
   - Verify health check endpoint exists
   - Confirm port configuration

## Railway Dashboard
Access your staging deployments via the Railway dashboard:
- Navigate to your project
- Select staging environment
- Monitor metrics and logs
- Manage environment variables

## Cost Management
- Railway charges based on resource usage
- Monitor usage in the dashboard
- Staging environment typically costs $5-15/month
- Set up billing alerts if needed

## Important Notes
- **STAGING ENVIRONMENT ONLY**: This deployment is for staging/development purposes only
- **Production discontinued**: No production environment support
- **Testing**: Use this environment for all development and testing
- **Schema**: All operations use the `staging` schema in the database

## Next Steps After Staging Deployment
1. Test all API endpoints in staging
2. Verify database operations against staging schema
3. Monitor performance and logs
4. Use for development and testing workflows
5. No production migration planned 