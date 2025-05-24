# Restaurants

This directory contains the code and assets for individual restaurant partner applications.

## Folder Structure

Each restaurant has its own subfolder within this directory. For example, `amigosstreettacos/` contains the specific application for Amigos Street Tacos.

The typical structure for a restaurant subfolder includes:

- `/app`: Contains the Next.js application code (pages, components, etc.).
- `/public`: Static assets like images, fonts, etc.
- `/lib`: Utility functions and libraries specific to the restaurant.
- `package.json`: Project dependencies and scripts.
- `next.config.mjs`: Next.js configuration.
- `README.md`: (Optional) A specific README for the restaurant's application, if needed for more detailed instructions.

## Adding a New Restaurant

To add a new restaurant:

1.  **Create a new subfolder:** Use a descriptive name for the restaurant (e.g., `newrestaurantname/`).
2.  **Initialize a new Next.js project:** You can either copy the structure from an existing restaurant or bootstrap a new Next.js application within the subfolder.
    ```bash
    npx create-next-app@latest newrestaurantname
    ```
3.  **Develop the restaurant-specific application:** Implement the required features and UI for the new restaurant.
4.  **Configuration:** Ensure all necessary configurations (API keys, environment variables, etc.) are set up correctly, preferably using environment variables and not hardcoding sensitive information.
5.  **Testing:** Thoroughly test the new restaurant application.
6.  **(Optional) Add a specific README:** If the new restaurant's application has unique setup steps or complexities, add a `README.md` inside its subfolder.
