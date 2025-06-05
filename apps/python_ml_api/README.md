ZORGO Python ML API - Functionality Overview

This document explains how the Python ML API works, what it does, its inputs/outputs, and how it integrates with the broader ZORGO system (e.g., frontend kiosks/websites and other backend services).
Core Purpose

The Python ML API is a specialized backend service dedicated to:

    Understanding Food: By analyzing ingredients (and eventually other features like preparation method, cuisine), it builds a "smart" numerical representation (vector) for each food item.

    Understanding User Tastes: It creates a numerical "taste profile vector" for each user based on their historical orders and real-time interactions (likes/dislikes).

    Providing Personalized Recommendations: It matches user taste profiles with item vectors to suggest dishes a user is likely to enjoy.

    Dynamic Learning: User profiles are updated in (near) real-time based on their swipe interactions, making the recommendations adaptive.

How the API Works (Simplified Flow)

    Data Preprocessing & Model Training (Offline/Periodic Task):

        The system first loads all item data (names, ingredients, etc.) and historical user order data from the Supabase database.

        Ingredient Standardization: Raw ingredient lists are cleaned and standardized (e.g., "Tomatoes" -> "tomato", "Grilled Onions" -> "grilled_onion").

        Ingredient Embeddings: A model (e.g., Word2Vec) is trained on these standardized ingredient lists. This gives each unique ingredient its own "smart" numerical vector that captures its meaning and relationships with other ingredients.

        Item Vectors: For every food item, its overall "smart" vector is created, typically by averaging the vectors of its constituent ingredients.

        Initial User Profiles: For users with past orders, their starting taste profile vector is created by averaging the item vectors of dishes they've historically ordered.

        These models and vectors are saved to disk and loaded into memory when the API server starts.

    API Interaction (Real-time):

        User Identification (Handled by Frontend/Main Backend):

            A user at a kiosk or on the website will identify themselves (e.g., via phone number, login).

            The frontend application (e.g., zorgo_site, zorgo_kiosk) or an intermediary backend service (e.g., zorgo_backend) is responsible for looking up the user's canonical user_id from Supabase based on their input (e.g., phone number).

            If it's a new user, the frontend/main backend handles creating the user in Supabase and obtaining their new user_id.

            The Python ML API always expects to receive a resolved user_id. It does not handle authentication or user creation itself.

        Getting Recommendations:

            Input: The frontend sends a GET request to an endpoint like /api/v1/recommendations/{user_id}.

            ML API Action:

                Retrieves the taste profile vector for the given user_id from its in-memory cache.

                If the user is new or has no profile, a "cold-start" strategy is used (e.g., using an average profile, or prompting for initial swipes on popular items).

                Compares the user's profile vector to the vectors of all available/relevant item vectors using a similarity measure (e.g., cosine similarity).

                Ranks items by similarity.

            Output: The API returns a list of recommended item_ids (and potentially similarity scores).

            Frontend Action: The frontend then fetches details (name, price, image) for these item_ids from Supabase to display them nicely.

        Handling Swipes (Like/Dislike - "Tinder for Food"):

            Input: When a user swipes on an item, the frontend sends a POST request to an endpoint like /api/v1/swipe. The request body includes:

                user_id

                item_id (of the swiped item)

                action ("like" or "dislike")

            ML API Action:

                Retrieves the current taste profile vector for the user_id.

                Retrieves the item vector for the item_id.

                Updates the user's profile vector in memory:

                    If "like": The profile is nudged to become more similar to the liked item's vector.

                    If "dislike": The profile is nudged to become less similar (or move away from) the disliked item's vector.

                This updated profile is immediately available for subsequent recommendation requests from that user.

            Output: The API returns a success status.

Key Concepts

    Vectors (Embeddings): Numerical representations that allow the ML model to understand and compare ingredients, items, and user tastes.

    Cosine Similarity: A common mathematical way to measure how similar two vectors are.

    Cold Start: The challenge of providing recommendations to new users (no history) or for new items (no interaction data). Initially handled by prompting swipes on popular items, or using average profiles.

    Implicit vs. Explicit Feedback:

        Implicit: User orders (we imply they liked it). Used for initial profile generation.

        Explicit: User swipes "like" or "dislike" (they explicitly tell us their preference). Used for real-time profile updates.

    CORS (Cross-Origin Resource Sharing): Security mechanism configured in the API to ensure only authorized frontends (like your zorgo_site) can make requests.

This API acts as the "recommendation brain," taking processed user identifiers and returning item suggestions, while also learning from direct user feedback.