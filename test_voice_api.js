const axios = require('axios');

// Test the voice ordering API
async function testVoiceAPI() {
    const testData = {
        transcribedText: "I want something spicy and healthy",
        userId: "test_user_123",
        franchiseId: 1
    };

    try {
        console.log('Testing voice API with:', testData);
        
        const response = await axios.post('http://localhost:3005/process-order', testData, {
            headers: {
                'Content-Type': 'application/json'
            }
        });

        console.log('API Response:', JSON.stringify(response.data, null, 2));
        
        // Check if response has expected format
        if (response.data.cartItems && response.data.responseText) {
            console.log('✅ API returned expected format');
            console.log('Items found:', response.data.cartItems.length);
            console.log('Response text:', response.data.responseText);
        } else {
            console.log('❌ API response format issue');
        }
        
    } catch (error) {
        console.error('❌ API Test failed:', error.message);
        if (error.response) {
            console.error('Response data:', error.response.data);
        }
    }
}

testVoiceAPI();