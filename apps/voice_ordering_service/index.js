const express = require('express');
const { Pool } = require('pg');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const axios = require('axios');
require('dotenv').config({ path: '.env.local' });

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3005;
const ML_API_URL = process.env.PYTHON_ML_API_URL;

// --- Database Configuration ---
// Make sure DATABASE_URL is set in your .env file
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// --- Gemini AI Configuration ---
// Make sure GEMINI_API_KEY is set in your .env file
if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not set");
}
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

// --- Helper Functions ---

/**
 * Fetches personalized recommendations from the Python ML API.
 * This forms the initial, curated list for the user.
 */
async function getPersonalizedRecommendations(userId, franchiseId, top_k = 15) {
    if (!ML_API_URL) {
        throw new Error("PYTHON_ML_API_URL is not set in the environment.");
    }
    const endpoint = `${ML_API_URL}/api/v2/unified-ml/recommendations`;
    console.log(`Fetching personalized recommendations for user ${userId} from ${endpoint}`);

    const requestBody = {
        user_id: userId,
        franchise_id: franchiseId,
        top_k: top_k,
        // Context can be added here in the future for even more nuanced recommendations
    };

    const response = await axios.post(endpoint, requestBody);
    // We only care about the list of recommendations from the response
    return response.data.recommendations;
}

/**
 * Fetches the full menu details for validation purposes.
 * This is a fallback and safety check.
 */
async function getFullMenu() {
    const query = `
      SELECT
        i.item_id, i.name as item_name, i.description, i.base_price, i.tags, i.image_url,
        COALESCE(
          (SELECT json_agg(json_build_object(
            'component_id', c.component_id, 'component_name', c.name, 'price', c.price, 'quantity', 1
          ))
          FROM item_components ic JOIN components c ON ic.component_id = c.component_id WHERE ic.item_id = i.item_id),
          '[]'::json
        ) as components
      FROM items i WHERE i.is_available = TRUE;
    `;
    const { rows } = await pool.query(query);
    return rows;
}

/**
 * Constructs the prompt for the Gemini AI model using a personalized list.
 */
function buildPrompt(transcribedText, recommendedItems) {
    const recommendationsString = JSON.stringify(recommendedItems, null, 2);

    return `
      You are a helpful kiosk ordering assistant for a restaurant called Zorgo.
      Your primary goal is to help a user choose items from a short, personalized list of recommendations that have been pre-selected for them based on their taste history.

      **User Request:** "${transcribedText}"

      **Personalized Recommendations List:**
      Here is the curated list of items the user is likely to enjoy. You should guide them towards one of these.
      ${recommendationsString}

      **Task:**
      Analyze the user's request and the personalized list. Identify the best items FROM THIS LIST to add to their cart.
      - If the user's request is vague (e.g., "what looks good?"), suggest the top item from the list.
      - If their request is specific (e.g., "I want the spicy salad"), find the matching item in the list.
      - If they ask for something that is NOT on this personalized list, gently guide them back. For example: "That's not on your recommended list for today, but based on your preferences, you might really like the Spicy Mango Tango Salad. Would you like to try that?"

      **Output Schema:**
      You MUST respond with ONLY a valid JSON object.
      The JSON object must have "cartItems" and "responseText" keys.

      - "cartItems": An array of objects to add to the cart. If no item is a good fit, this can be an empty array. Each object must conform to this structure, using data ONLY from the provided recommendations list:
        {
          "item_id": number,
          "item_name": string,
          "quantity": number,
          "base_price": number,
          "comments": string,
          "components": [ { "component_id": number, "component_name": string, "quantity": number, "price": number } ]
        }

      - "responseText": A friendly, natural language string to be spoken back to the user. This is your main tool for conversation.

      **Example Interaction:**
      User Request: "I want something healthy and light"
      (Assuming the Spicy Mango Tango Salad is at the top of the provided recommendations list)
      Expected JSON Output:
      {
        "cartItems": [
          {
            "item_id": 101,
            "item_name": "Spicy Mango Tango Salad",
            "quantity": 1,
            "base_price": 1299,
            "comments": "User requested a healthy and light option, this was the best match from their recommendations.",
            "components": [
              // ... components for the salad
            ]
          }
        ],
        "responseText": "Based on your preferences, the Spicy Mango Tango Salad sounds like a perfect fit! I've added one to your cart."
      }
    `;
}

// --- Main Endpoint ---

app.post('/process-order', async (req, res) => {
    const { transcribedText, userId, franchiseId } = req.body;

    if (!transcribedText || !userId || !franchiseId) {
        return res.status(400).json({ error: 'transcribedText, userId, and franchiseId are required' });
    }

    try {
        // Step 1: Fetch personalized recommendations from the ML API.
        const recommendedItems = await getPersonalizedRecommendations(userId, franchiseId);
        if (!recommendedItems || recommendedItems.length === 0) {
            console.log(`No personalized recommendations found for user ${userId}.`);
            return res.status(200).json({
                cartItems: [],
                responseText: "I couldn't find any specific recommendations for you right now. You can try ordering by name!"
            });
        }
        console.log(`Received ${recommendedItems.length} recommendations.`);

        // Step 2: Build the prompt and query the AI with the curated list.
        const prompt = buildPrompt(transcribedText, recommendedItems);

        console.log("Sending curated request to Gemini...");
        const result = await model.generateContent({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json" },
        });

        const response = result.response;
        const aiJson = JSON.parse(response.text());
        console.log("Received AI response:", aiJson);

        // Step 3: Validate the AI's response against the RECCOMENDED items.
        const recommendationMap = new Map(recommendedItems.map(item => [item.item_id, item]));
        if(aiJson.cartItems){
            for (const cartItem of aiJson.cartItems) {
                if (!recommendationMap.has(cartItem.item_id)) {
                    console.error(`Validation failed: AI suggested an item NOT in the personalized list: ID ${cartItem.item_id}`);
                    return res.status(400).json({
                        error: "Validation failed: AI hallucinated an item.",
                        responseText: `I'm sorry, I couldn't find an item called "${cartItem.item_name}" on your recommended list. Please choose from the options provided.`
                    });
                }
            }
        }
        console.log("AI response validated successfully.");

        // Step 4: Send the validated data to the client.
        res.status(200).json(aiJson);

    } catch (error) {
        console.error('Error processing order:', error.message);
        res.status(500).json({
             error: 'Failed to process your request.',
             responseText: "I'm sorry, I'm having a little trouble right now. Please try asking again."
        });
    }
});


app.listen(PORT, () => {
    console.log(`Voice ordering service listening on port ${PORT}`);
}); 