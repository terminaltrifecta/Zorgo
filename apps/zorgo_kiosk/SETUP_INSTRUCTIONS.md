# ✅ ML API Tinder Swipe Setup - WORKING WITH EXISTING DATABASE

This guide shows you how to use the **working** Tinder-style swipe feature with your existing Supabase database and the ML API.

## 🎉 Current Status: WORKING!

✅ **ML API Server**: Running on http://localhost:8000  
✅ **Database Integration**: Connected to your existing Supabase database  
✅ **Tinder Swipe UI**: Beautiful card-based interface ready  
✅ **User Recognition**: Phone number lookup working  
✅ **Recommendation Engine**: Providing personalized food suggestions  
✅ **Preference Learning**: Recording swipes and updating user profiles  

## 🔧 What's Already Set Up

### 1. ✅ Environment Configuration
Your environment is configured with:
- **Supabase URL**: `https://dhnpoxorllfdobwftkyb.supabase.co`
- **ML API URL**: `http://localhost:8000`
- **Database**: Using your existing `customers` and `items` tables

### 2. ✅ ML API Server
The ML API is running with:
- **Health Check**: http://localhost:8000/health
- **Recommendations**: `GET /api/v1/recommendations/{user_id}`
- **Swipe Recording**: `POST /api/v1/recommendations/swipe`
- **Mock Data**: 16 food items with recommendation vectors

### 3. ✅ Database Schema
Your existing tables are being used:
- **`customers`**: `customer_id`, `first_name`, `last_name`, `phone_number`, `email`, `points`
- **`items`**: `item_id`, `name`, `price`, `ingredients`, `status_id`, `category_id`

## 🚀 How to Test Right Now

### Test the ML API:
```bash
# Health check
curl http://localhost:8000/health

# Get recommendations for user 123
curl "http://localhost:8000/api/v1/recommendations/123?limit=5"

# Record a swipe
curl -X POST "http://localhost:8000/api/v1/recommendations/swipe?user_id=123&item_id=2&action=like"
```

### Test the Kiosk:
1. **Start the kiosk**: `cd apps/zorgo_kiosk && npm start`
2. **Enter phone number**: Try any 10-digit number
3. **New users**: Will create account and show Tinder swipe interface
4. **Existing users**: Will recognize and show "Welcome back!"

## 🔄 Complete User Flow (WORKING)

### New User Journey:
1. **Phone Entry** → User enters 10-digit phone number (e.g., 5551234567)
2. **Account Creation** → New customer record created in your database
3. **ML Recommendations** → API provides 15 personalized food recommendations
4. **Tinder Swiping** → Beautiful card interface with swipe animations
5. **Preference Learning** → Each swipe recorded to build user profile
6. **Personalized Menu** → Regular menu enhanced with learned preferences

### Existing User Journey:
1. **Phone Entry** → User enters existing phone number
2. **User Recognition** → "Welcome back, [FirstName]!"
3. **Updated Recommendations** → ML API provides fresh recommendations
4. **Optional Swiping** → "Discover" button to update preferences
5. **Enhanced Menu** → Menu with accumulated preferences

## 🧪 Testing Scenarios (Ready to Use)

### Test New User:
- **Phone**: 5551234567 (or any number not in your database)
- **Expected**: Account creation → Swipe interface → Menu

### Test Existing User:
- **Phone**: Use a number from your existing customers table
- **Expected**: Recognition → Welcome message → Optional swipe → Menu

### Test ML Learning:
1. Swipe through 5-10 items (mix of likes/dislikes)
2. Get new recommendations
3. Notice how recommendations change based on swipes

## 🎯 Key Features (All Working)

```bash
cd apps/zorgo_kiosk
npm install @supabase/supabase-js
```

### 3. Start the ML API Server

**Option A: If you have the python_ml_api set up:**
```bash
cd apps/python_ml_api
pip install -r requirements.txt
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

**Option B: If you need to set up the python_ml_api:**
```bash
cd apps/python_ml_api
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install uvicorn fastapi pandas scikit-learn numpy python-multipart
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 4. Start the Kiosk

```bash
cd apps/zorgo_kiosk
npm start
# or
npx expo start
```

## 🔄 Complete User Flow

### New User Journey:
1. **Phone Entry** → User enters 10-digit phone number
2. **Account Creation** → New customer record created in database
3. **ML Recommendations** → Cold start recommendations from ML API
4. **Tinder Swiping** → User swipes through 5-10 food recommendations
5. **Preference Learning** → Each swipe recorded to ML API for learning
6. **Personalized Menu** → Regular menu with learned preferences

### Existing User Journey:
1. **Phone Entry** → User enters phone number
2. **User Recognition** → "Welcome back, [FirstName]!"
3. **Updated Recommendations** → ML API provides updated recommendations
4. **Optional Swiping** → "Discover" button to update preferences
5. **Personalized Menu** → Menu with previous + new preferences

## 🗄️ Database Schema Used

Your existing tables are already compatible:

### `customers` table:
- `customer_id` (bigint, primary key)
- `first_name` (text)
- `last_name` (text)  
- `email` (text)
- `phone_number` (bigint)
- `points` (bigint)

### `items` table:
- `item_id` (bigint, primary key)
- `franchise_id` (bigint)
- `name` (text)
- `price` (real)
- `ingredients` (json)
- `status_id` (smallint)
- `category_id` (integer)

## 🧪 Testing Scenarios

### Test New User:
1. Enter a phone number not in your database (e.g., 5551234567)
2. Should see "New user detected, creating account..."
3. Goes through complete swipe experience
4. Check database - new customer record should be created

### Test Existing User:
1. Enter a phone number that exists in your database
2. Should see "Welcome back, [Name]!"
3. Can either swipe more or skip to menu
4. Previous preferences should influence recommendations

### Test ML API Integration:
1. Open browser to http://localhost:8000/docs
2. Should see FastAPI documentation
3. Try GET `/api/v1/recommendations/{user_id}`
4. Try POST `/api/v1/swipe` with test data

## 🚨 Troubleshooting

### "supabaseUrl is required" error:
- Make sure `.env` file exists in `apps/zorgo_kiosk/`
- Check environment variable names match exactly
- Restart the Expo development server after adding `.env`

### ML API connection issues:
- Verify ML API is running on port 8000
- Check http://localhost:8000/health endpoint
- Make sure `EXPO_PUBLIC_ML_API_URL` matches API server address

### Database connection issues:
- Verify Supabase credentials are correct
- Check if your IP is allowed in Supabase (should be by default)
- Test connection in Supabase SQL editor

### No food recommendations:
- Check that items table has data with `status_id = 1` (available)
- Verify ML API is returning valid recommendations
- Check console logs for API errors

## 🎯 Key Features

- ✅ **Smart User Recognition**: Automatic lookup by phone number
- ✅ **Beautiful Tinder UI**: Card swiping with animations and visual feedback
- ✅ **ML Integration**: Real-time preference learning from each swipe
- ✅ **Progress Tracking**: Shows progress through swipe session
- ✅ **Confidence Scores**: "% Match" displayed on each food card
- ✅ **Flexible Flow**: Skip option after minimum swipes
- ✅ **Error Handling**: Graceful fallbacks if ML API is unavailable
- ✅ **Existing Integration**: Works with your current kiosk and menu system

## 📁 Modified Files

- `apps/zorgo_kiosk/app/services/mlApiService.ts` - ML API integration
- `apps/zorgo_kiosk/app/components/TinderSwipe.tsx` - Tinder UI component  
- `apps/zorgo_kiosk/app/main/kiosk.tsx` - Enhanced phone flow
- `apps/zorgo_kiosk/app/config/environment.ts` - Configuration management

The integration preserves all your existing functionality while adding the ML-powered recommendation engine seamlessly! 