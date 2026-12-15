# Salogi: customer web app

A clickable prototype of the customer side of Salogi, a warehouse rental marketplace for Saudi Arabia. It covers searching warehouses, requesting a booking, owner approval, e-signing the rental agreement, paying in advance, and managing and extending rentals.

It is frontend only: all data is dummy data saved in your browser.

## Run it

```
npm install
npm run dev
```

Then open the address Vite prints, usually http://localhost:5173.

## Try the flow

1. Search from the home page and open a warehouse.
2. Choose a storage zone, how much space you need and your dates, then select **Request booking**.
3. Log in with any email and password, then send the request.
4. On the booking page, use **Demo controls** to approve the request as the warehouse owner.
5. Sign the agreement, then pay. Card payments ask for a code; any 6 digits works.
6. Manage the rental from **My bookings**, where you can extend it by days or months.

**Profile → Reset demo data** restores the starting bookings.

Built with React, TypeScript, Vite, Tailwind CSS, Framer Motion and Zustand.
