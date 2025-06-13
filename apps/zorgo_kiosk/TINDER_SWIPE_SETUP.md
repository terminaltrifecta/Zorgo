# 🎯 Tinder Swipe for Food - Kiosk Integration

## 🚀 What We Built

A complete **Tinder-style swiping experience** for food recommendations that integrates with the ML API to learn user preferences and provide personalized suggestions.

### ✨ Key Features

1. **Phone Number Entry** - Users enter their phone number
2. **Smart User Lookup** - System checks if user exists or creates new account
3. **ML-Powered Recommendations** - Gets personalized food suggestions from ML API
4. **Tinder Swiping Interface** - Beautiful swipe cards with animations
5. **Preference Learning** - Each swipe is recorded to improve future recommendations
6. **Seamless Menu Integration** - After swiping, users see personalized menu

---

## 🔧 Testing Flow

### For **New Users**:
1. Enter phone number (e.g., `5551234567`)
2. System creates new user account
3. Shows Tinder swipe interface with ML recommendations
4. User swipes through 5-10 food items
5. Each swipe recorded in ML API to build preference profile
6. After swiping, user sees regular menu with learned preferences

### For **Existing Users**:
1. Enter phone number of existing user
2. System recognizes user and shows "Welcome back!"
3. Shows Tinder swipe interface with updated recommendations
4. User can swipe to further refine preferences
5. Can also click "Discover" button in header to restart swiping anytime

---

## 🛠️ Setup Instructions

### 1. Environment Setup
Create a `.env` file in the kiosk directory with:
```bash
EXPO_PUBLIC_SUPABASE_URL=your_supabase_url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
EXPO_PUBLIC_ML_API_URL=http://localhost:8000
```

### 2. ML API Setup
Make sure the `python_ml_api` is running:
```bash
cd ../python_ml_api
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 3. Database Setup
Ensure you have a `customers` table in Supabase:
```sql
CREATE TABLE customers (
  customer_id SERIAL PRIMARY KEY,
  phone_number VARCHAR(15) UNIQUE NOT NULL,
  name VARCHAR(255),
  created_at TIMESTAMP DEFAULT NOW()
);
```

### 4. Start Kiosk
```bash
cd apps/zorgo_kiosk
npm start
```

---

## 🧪 Test Scenarios

### Test Case 1: New User Journey
1. Enter phone: `5551111111`
2. Verify "Looking up your account..." message
3. Confirm "New user detected, creating account..." in console
4. Experience Tinder swipe interface
5. Complete 5+ swipes
6. Verify swipes recorded in ML API logs
7. Transition to regular menu

### Test Case 2: Returning User Journey  
1. Enter phone: `5551111111` (same as above)
2. Verify "Welcome back!" message
3. See updated recommendations based on previous swipes
4. Test "Discover" button in header
5. Verify preferences are persistent

### Test Case 3: ML API Integration
1. Check ML API logs for swipe records:
   ```bash
   # Should see logs like:
   # User 123 swiped like on item 456
   # Swipe recorded: {...}
   ```
2. Verify recommendations improve after swipes
3. Test both new and existing user recommendation differences

---

## 🎨 UI Features

- **Beautiful Animations**: Cards slide and rotate on swipe
- **Visual Feedback**: "LIKE" and "NOPE" indicators
- **Progress Tracking**: Shows swipe count and progress bar
- **Match Percentage**: Displays ML confidence score
- **User Welcome**: Personalized messages for returning users
- **Skip Option**: Users can skip after minimum swipes
- **Discover Button**: Easy access to restart swiping

---

## 🔗 Integration Points

### With ML API:
- `GET /api/v1/recommendations/{user_id}` - Get personalized recommendations
- `POST /api/v1/swipe` - Record user swipe actions

### With Supabase:
- User lookup by phone number
- New user creation
- Menu item details retrieval

### With Existing Kiosk:
- Seamless integration with phone input flow
- Works with existing menu and cart system
- Preserves all existing kiosk functionality

---

## 🚨 Error Handling

- **ML API Offline**: Gracefully falls back to regular menu
- **Network Issues**: Shows loading states and error recovery
- **Invalid Phone**: Validates phone number format
- **Database Errors**: Continues with limited functionality

The system is designed to **always work** even if ML components fail!

---

## 🎯 Testing ML Learning

To verify the ML system is learning:

1. **Create Test User**: Use phone `5559999999`
2. **Like Specific Items**: Swipe right on burgers, pizzas
3. **Dislike Others**: Swipe left on salads, soups  
4. **Check Recommendations**: Enter same phone again
5. **Verify Improvement**: Should see more burgers/pizzas recommended

The ML API learns from each swipe and updates user preferences in real-time!

---

Ready to test the future of food discovery! 🍔❤️ 