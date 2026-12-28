# NovaCart AI — E-Commerce Platform

Full-stack e-commerce platform with product catalogue, search, shopping cart, wishlists, transactional inventory decrement, **test-mode checkout (never stores raw card details)**, order history, reviews, and tag-affinity AI product recommendations.

- **Stack**: React + Vite + TypeScript + Tailwind | Express + TypeScript + Prisma + Zod + JWT | PostgreSQL 15+ | Vitest + Supertest
- **Schema**: `users`, `categories`, `products`, `carts`, `cart_items`, `wishlists`, `orders`, `order_items`, `payments`, `reviews` ([database/schema.sql](database/schema.sql)).
- **Run Backend**: `cd backend && npm install && npx prisma generate && npx prisma db push && npm run dev` (port `5005`). Tests: `npm test`.
- **Run Frontend**: `cd frontend && npm install && npm run dev` (port `5177`). Build: `npm run build`.
- **License**: MIT.
