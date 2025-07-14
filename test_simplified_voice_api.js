const axios = require('axios');

// Test multiple scenarios
async function runAllTests() {
    console.log('=== Testing Simplified Voice API ===\n');
    
    const testCases = [
        {
            input: "I want something spicy",
            franchise_id: 1,
            description: "Spicy food request"
        },
        {
            input: "What's good today?",
            franchise_id: 1,
            description: "General recommendation request"
        },
        {
            input: "I want a salad",
            franchise_id: 1,
            description: "Specific item type request"
        },
        {
            input: "Give me a burger",
            franchise_id: 1,
            description: "Burger request"
        },
        {
            input: "I'm hungry, what do you recommend?",
            franchise_id: 1,
            description: "Open-ended recommendation"
        }
    ];

    for (const testCase of testCases) {
        console.log(`\n--- ${testCase.description} ---`);
        console.log('Input:', testCase.input);
        
        try {
            const response = await axios.post('http://localhost:3005/voice-order', testCase, {
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            console.log('✅ SUCCESS');
            console.log('Items:', response.data.items);
            console.log('Confirmation:', response.data.confirmation);
            
        } catch (error) {
            console.error('❌ FAILED:', error.message);
            if (error.response) {
                console.error('Response:', error.response.data);
            }
        }
    }
}

runAllTests();