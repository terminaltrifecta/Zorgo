# 🚂 Railway Deployment Directory Fix

## ❌ **Error: "Could not find root directory: apps/python_ml_api"**

This error occurs because you're deploying from the wrong directory.

## ✅ **Solution: Deploy from Correct Directory**

### **Method 1: Deploy from zorgo_backend directory (Recommended)**

```bash
# Navigate to the correct directory
cd /home/aidenalazo/Documents/GitHub/Zorgo/apps/zorgo_backend

# Deploy both services from here
railway init
railway up
```

The `railway.toml` in this directory will deploy both services:
- `python_ml_api/` → zorgo-kiosk-ml-api
- `vector_worker/` → zorgo-vector-worker

### **Method 2: Deploy Individual Services**

If you want to deploy them separately:

#### **Deploy ML API:**
```bash
cd /home/aidenalazo/Documents/GitHub/Zorgo/apps/zorgo_backend/python_ml_api
railway init
railway up
```

#### **Deploy Vector Worker:**
```bash
cd /home/aidenalazo/Documents/GitHub/Zorgo/apps/zorgo_backend/vector_worker
railway init
railway up
```

## 🗂️ **Correct Directory Structure**

```
Zorgo/
└── apps/
    └── zorgo_backend/              ← Deploy from HERE for both services
        ├── railway.toml            ← Multi-service config
        ├── python_ml_api/          ← Service 1
        │   ├── railway.toml        ← Individual config
        │   ├── Dockerfile
        │   ├── requirements.txt
        │   └── app/
        └── vector_worker/          ← Service 2
            ├── railway.toml        ← Individual config
            ├── requirements.txt
            └── main.py
```

## 🚀 **Quick Fix Script**

```bash
#!/bin/bash
cd /home/aidenalazo/Documents/GitHub/Zorgo/apps/zorgo_backend

echo "🚂 Deploying from zorgo_backend directory..."
echo "Current directory: $(pwd)"
echo "Contents:"
ls -la

# Initialize and deploy
railway login  # If not already logged in
railway init
railway up
```

## 🔧 **Alternative: Update railway.toml**

If you prefer to deploy from a different directory, update the `rootDirectory` paths:

```toml
# If deploying from Zorgo root
[[services]]
name = "zorgo-kiosk-ml-api"
rootDirectory = "apps/zorgo_backend/python_ml_api"

[[services]]
name = "zorgo-vector-worker"
rootDirectory = "apps/zorgo_backend/vector_worker"
```

## ⚡ **Recommended Deployment Steps**

1. **Navigate to zorgo_backend:**
   ```bash
   cd /home/aidenalazo/Documents/GitHub/Zorgo/apps/zorgo_backend
   ```

2. **Verify directory contents:**
   ```bash
   ls -la
   # Should see: python_ml_api/, vector_worker/, railway.toml
   ```

3. **Deploy:**
   ```bash
   railway up
   ```

4. **Set environment variables in Railway dashboard**

## 🎯 **Expected Success Output**

```
✅ zorgo-kiosk-ml-api deployed successfully!
🌐 Service URL: https://zorgo-kiosk-ml-api-production-xxxx.up.railway.app

✅ zorgo-vector-worker deployed successfully!
🌐 Service URL: https://zorgo-vector-worker-production-xxxx.up.railway.app
```

Deploy from the `zorgo_backend` directory and it should work perfectly! 🚀