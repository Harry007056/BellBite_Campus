# BellBite Campus

BellBite Campus is a campus canteen ordering application. This repository contains a React 19, TypeScript, and Vite frontend plus an Express, MongoDB, and Mongoose API in `bellbite-campus-backend`.

## Run locally

1. Configure the backend environment in `bellbite-campus-backend/.env`:
   - `PORT` (defaults to `5000`)
   - `MONGO_URI`
   - `JWT_SECRET`
   - `CLIENT_URL` (for example `http://localhost:5173`)
   - SMTP settings for password recovery: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, and optionally `SMTP_SECURE` (`true` or `false`; defaults to secure for port `465`)
   - Razorpay credentials (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`) for online payments
   - Optional `PRICING_PLANS_JSON` to configure subscription plans and monthly INR prices
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` for menu, profile, and special-menu images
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

Locally, the frontend uses `http://localhost:5000/api` by default. Production builds use `https://bellbite-campus.onrender.com/api`; configure `VITE_API_BASE_URL` and `VITE_SOCKET_URL` in the deployment environment if your backend uses a different URL. For local overrides, set these values in a root `.env.local` file. The API CORS origin must match `CLIENT_URL`.

Use HTTPS in production. Student accounts require a unique College ID. Exactly one active Admin account is allowed: public Admin registration is available only when no active Admin exists, such as after the current Admin is deactivated or deleted. Staff accounts are created by the active Admin.

## Implemented workflows

- Public registration is for students and faculty. A single Admin can register only when no active Admin account exists. Student accounts require a unique College ID. Canteen Staff accounts can only be created by an authenticated Admin.
- JWTs are held in tab-scoped `sessionStorage`; logout clears the local token because the API does not expose a token-revocation endpoint.
- Forgot password sends a single-use reset link that expires after 15 minutes. Configure SMTP and `CLIENT_URL` in the backend environment to enable email delivery; resetting a password invalidates existing sessions.
- Menu browsing, category/search filters, cart quantity updates, ordering, order cancellation, and order history use the live REST API.
- Checkout supports pay-at-pickup and Razorpay online payment, including server-side payment verification.
- Canteen staff and admins can process orders and manage menu availability; admins also have sales analytics, menu removal, and staff-account management.
- Order status and notifications use the backend Socket.IO events, with order status polling as a fallback.
- Admin overview revenue and order counts are aggregated from MongoDB and refresh on order/payment events. Preparation countdown deadlines are persisted with orders; admins can adjust them while orders are active.
- Students and faculty can review items in completed orders. They can edit or remove their own reviews; admins can moderate reviews from the admin dashboard.
- Admins can manage date-specific specials with Cloudinary images. Available specials for the current India Standard Time date appear at the top of the menu page and refresh automatically.

## Validation

```powershell
npm run build
npm test
```

The frontend does not currently have a separate UI test suite. `npm test` runs focused backend validation tests for preparation timers and review input.
