# BellBite Campus

BellBite Campus is a campus canteen ordering application. This repository contains a React 19, TypeScript, and Vite frontend plus an Express, MongoDB, and Mongoose API in `bellbite-campus-backend`.

## Run locally

1. Configure the backend environment in `bellbite-campus-backend/.env`:
   - `PORT` (defaults to `5000`)
   - `MONGO_URI`
   - `JWT_SECRET`
   - `CLIENT_URL` (for example `http://localhost:5173`)
   - Razorpay credentials (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`) for online payments
   - Cloudinary credentials for menu and profile images
2. Install and start the backend:

   ```powershell
   cd bellbite-campus-backend
   npm install
   npm run dev
   ```

3. In the repository root, install and start the frontend:

   ```powershell
   npm install
   npm run dev
   ```

The frontend uses `http://localhost:5000/api` by default. Override the API base with `VITE_API_BASE_URL` and the Socket.IO origin with `VITE_SOCKET_URL` in a root `.env.local` file. The API CORS origin must match `CLIENT_URL`.

## Implemented workflows

- Public registration is for students and faculty. Admins create canteen staff and admin accounts from the admin dashboard.
- JWTs are held in tab-scoped `sessionStorage`; logout clears the local token because the API does not expose a token-revocation endpoint.
- Menu browsing, category/search filters, cart quantity updates, ordering, order cancellation, and order history use the live REST API.
- Checkout supports pay-at-pickup and Razorpay online payment, including server-side payment verification.
- Canteen staff and admins can process orders and manage menu availability; admins also have sales analytics, menu removal, and staff-account management.
- Order status and notifications use the backend Socket.IO events, with order status polling as a fallback.

The current backend does not expose forgot/reset-password or user-directory endpoints, so these unsupported workflows are not included.

## Validation

```powershell
npm run build
```

The root `npm test` script is currently a placeholder; no frontend test suite is configured.
