# Zorgo Website

This directory contains the source code for the Zorgo marketing and informational website.

## Overview

The Zorgo website serves as the main online presence for Zorgo. Its key functionalities include:
- Providing information about Zorgo's services and products.
- User registration and login (potentially).
- Displaying restaurant partners and menus.
- Marketing and promotional content.

## Tech Stack

- **Framework:** [Next.js](https://nextjs.org/) (as indicated by the existing content)
- **Language:** TypeScript
- **Styling:** Tailwind CSS (likely, given `tailwind.config.ts` and `globals.css` in the project structure)
- **UI Components:** Shadcn UI (indicated by `components.json`)
- **Deployment:** Vercel (as indicated by the existing content)
- **Backend Integration:** Likely interacts with Zorgo backend services via APIs. Supabase might be used for authentication or data (indicated by `utils/supabase/`).

## Project Structure Highlights

- `app/`: Main application code using Next.js App Router.
  - `(pages)/`: Different pages of the site (e.g., `about`, `contact`, `dashboard`).
  - `layout.tsx`: Main layout component.
  - `page.tsx`: Entry page for the root.
  - `navbar.tsx`, `footer.tsx`: Common layout components.
- `components/`: Reusable UI components, potentially including Shadcn UI components.
- `lib/`: Utility functions.
- `public/`: Static assets.
- `utils/`: Utility functions, possibly including Supabase client setup.
- `next.config.js`: Next.js configuration.
- `tailwind.config.ts`: Tailwind CSS configuration.
- `package.json`: Project dependencies and scripts.
This is a [Next.js](https://nextjs.org/) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/basic-features/font-optimization) to automatically optimize and load Inter, a custom Google Font.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js/) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/deployment) for more details.

## Contributing

We welcome contributions to enhance the Zorgo website! Please follow these general guidelines:

1.  **Branching:** Create a new branch for your feature or bug fix from the `main` or `develop` branch (please confirm the primary development branch).
    ```bash
    git checkout -b feature/your-feature-name
    ```
2.  **Code Style:**
    *   Follow the existing code style and conventions.
    *   Ensure your code is well-commented, especially for complex logic.
    *   Run any linters or formatters if configured for the project (e.g., ESLint, Prettier).
3.  **Commits:** Write clear and concise commit messages.
4.  **Pull Requests (PRs):**
    *   Submit PRs to the primary development branch.
    *   Provide a detailed description of the changes in your PR.
    *   Ensure your PR passes any automated checks or tests.
    *   Request a review from team members.
5.  **Environment Variables:** Do not commit sensitive information directly. Use environment variables for API keys, secrets, etc. Check for a `.env.example` or similar file for guidance.

Specific details on project setup (like required environment variables) should be obtained from the team if not present in this README.
