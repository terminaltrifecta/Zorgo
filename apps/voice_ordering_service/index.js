const express = require("express");
const { Pool } = require("pg");
const { GoogleGenerativeAI } = require("@google/generative-ai");
require("dotenv").config({ path: ".env.local" });

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3005;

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
 * Fetches available menu items for the given franchise using staging schema.
 */
async function getMenuItems(franchiseId) {
  const query = `
      SELECT 
        i.item_id,
        i.name as item_name,
        i.price,
        bi.name as base_item_name,
        c.name as category_name,
        bi.franchise_id,
        COALESCE(
          STRING_AGG(comp.name, ', ' ORDER BY comp.name), 
          ''
        ) as components_list
      FROM staging.items i
      JOIN staging.base_items bi ON i.base_item_id = bi.base_item_id
      LEFT JOIN staging.categories c ON bi.category_id = c.category_id
      LEFT JOIN staging.item_components ic ON i.item_id = ic.item_id
      LEFT JOIN staging.components comp ON ic.component_id = comp.id
      WHERE bi.franchise_id = $1
        AND (i.status_id IS NULL OR i.status_id != (
          SELECT status_id FROM staging.item_statuses WHERE status = 'Archived'
        ))
      GROUP BY i.item_id, i.name, i.price, bi.name, c.name, bi.franchise_id
      ORDER BY c.name NULLS LAST, bi.name, i.name;
    `;
  const { rows } = await pool.query(query, [franchiseId]);
  return rows;
}

/**
 * Constructs an enhanced prompt for the voice ordering endpoint.
 */
function buildVoiceOrderPrompt(input, menuItems) {
  const menuString = JSON.stringify(menuItems, null, 2);

  return `
      You are an expert kiosk ordering assistant for Zorgo restaurant.
      Your goal is to help customers choose the perfect menu items based on their voice requests.

      **Customer Request:** "${input}"

      **Complete Menu (with full details):**
      ${menuString}

      **Understanding the Menu Data:**
      Each menu item contains:
      - item_id: The unique identifier you MUST use in your response
      - item_name: The specific item variant name (e.g., "Classic Power Bowl")
      - base_item_name: The main category (e.g., "Power Bowl")
      - category_name: The menu category (e.g., "Protein Bowls")
      - price: Price in cents (divide by 100 for dollars)
      - components_list: Available ingredients/components

      **Your Task:**
      1. CAREFULLY analyze the customer's request
      2. Match their needs to available menu items using ALL available data:
         - item_name and base_item_name for direct matches
         - category_name for general requests ("I want a salad" → look for salad categories)
         - components_list for ingredient-based requests ("something with chicken")

      **Matching Guidelines:**
      - For specific requests: Find exact or closest matches by name/ingredients
      - For general requests ("what's good?", "I'm hungry"): Suggest 1-2 popular items from different categories
      - For dietary requests ("vegetarian", "healthy"): Use components to match
      - For spice/flavor requests: Look for keywords in names and components
      - Always prioritize items that best match the customer's intent

      **Response Format:**
      You MUST respond with ONLY a valid JSON object:
      {
        "items": [array of item_id numbers from the menu - ONLY use item_id values that exist in the provided menu],
        "confirmation": "A friendly sentence confirming the selection with actual item names"
      }

      **Examples:**
      Customer: "I want something spicy"
      → Look for items with "spicy", "hot", "jalapeño" in names/components
      → Response: {"items": [103], "confirmation": "I've selected the Spicy Chicken Burrito for you!"}

      Customer: "What salads do you have?"
      → Look for category_name containing "salad" or item names with "salad"
      → Response: {"items": [205, 206], "confirmation": "I recommend the Caesar Salad and Garden Salad!"}

      Customer: "I'm really hungry"
      → Suggest substantial items like burritos, bowls, or combo meals
      → Response: {"items": [101, 150], "confirmation": "For a hearty meal, try the California Burrito and Loaded Nachos!"}

      **CRITICAL:** Only use item_id numbers that exist in the provided menu data.
    `;
}

// --- Voice Order Endpoint ---

app.post("/voice-order", async (req, res) => {
  const { input, franchise_id } = req.body;

  if (!input || !franchise_id) {
    return res
      .status(400)
      .json({ error: "input and franchise_id are required" });
  }

  try {
    // Step 1: Fetch available menu items for the franchise
    const menuItems = await getMenuItems(franchise_id);
    if (!menuItems || menuItems.length === 0) {
      console.log(`No menu items found for franchise ${franchise_id}.`);
      return res.status(200).json({
        items: [],
        confirmation:
          "I couldn't find any menu items right now. Please try again!",
      });
    }
    console.log(
      `Found ${menuItems.length} menu items for franchise ${franchise_id}.`
    );

    // Step 2: Build prompt for the AI
    const prompt = buildVoiceOrderPrompt(input, menuItems);

    console.log("Sending request to Gemini...");
    const result = await model.generateContent({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json" },
    });

    const response = result.response;
    const aiJson = JSON.parse(response.text());
    console.log("Received AI response:", aiJson);

    // Step 3: Validate the AI's response against the menu items
    const menuMap = new Map(menuItems.map((item) => [item.item_id, item]));
    if (aiJson.items && aiJson.items.length > 0) {
      for (const itemId of aiJson.items) {
        if (!menuMap.has(itemId)) {
          console.error(
            `Validation failed: AI suggested an item NOT in the menu: ID ${itemId}`
          );
          return res.status(400).json({
            error: "Validation failed: AI suggested invalid item.",
            confirmation:
              "I'm sorry, I couldn't find that item on the menu. Please try asking again.",
          });
        }
      }
    }
    console.log("AI response validated successfully.");

    // Step 4: Send the validated data to the client
    res.status(200).json({
      items: aiJson.items || [],
      confirmation: aiJson.confirmation || "I've selected your items!",
    });
  } catch (error) {
    console.error("Error processing voice order:", error.message);
    res.status(500).json({
      error: "Failed to process your request.",
      confirmation:
        "I'm sorry, I'm having trouble right now. Please try asking again.",
    });
  }
});

// --- Health Check Endpoint ---
app.get("/", (req, res) => {
  res.status(200).json({
    status: "healthy",
    message: "Voice ordering service is running",
    version: "1.0.0",
  });
});

app.listen(PORT, () => {
  console.log(`Voice ordering service listening on port ${PORT}`);
});
