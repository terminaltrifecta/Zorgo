# Working Implementation - Complete Flow Analysis

## Overview
This document describes exactly how the payment flow works in the working implementation. No comparisons, just pure analysis.

---

## Payment Page (`payment/page.tsx`)

### Imports
```typescript
import { loadStripe, StripeElementsOptions } from "@stripe/stripe-js";
import { Elements } from "@stripe/react-stripe-js";
import { calculateOrderTotal, CartStore, LocationStore } from "@zorgo";
```

**Key Points:**
- `loadStripe` imported directly from `@stripe/stripe-js`
- Zustand stores (`CartStore`, `LocationStore`) imported directly from `@zorgo`
- No hooks, no service abstractions

### Constants
```typescript
type StripePromise = ReturnType<typeof loadStripe> | null;

const API_SERVICES_BASE_URL =
  process.env.NODE_ENV === "development"
    ? "http://localhost:4000"
    : "https://api.zorgotech.com";
```

**Key Points:**
- `StripePromise` is the return type of `loadStripe()` which is `Promise<Stripe | null>`
- API URL determined by `NODE_ENV` at module level (not dynamic)
- No runtime detection, just build-time environment variable

### Component State
```typescript
const [clientSecret, setClientSecret] = useState("");
const [stripePromise, setStripePromise] = useState<StripePromise>(null);

const order = CartStore((state) => state.workingOrder);
const selectedLocation = LocationStore((state) => state.selectedLocation);
```

**Key Points:**
- `clientSecret`: string from backend response
- `stripePromise`: Stores the Promise itself, NOT the resolved Stripe instance
- Direct Zustand selectors - no hooks wrapper
- `order` and `selectedLocation` are reactive (re-render when store changes)

### Total Calculation
```typescript
const subtotal = calculateOrderTotal(order);
const total = parseFloat(((subtotal / 100) * 1.06).toFixed(2));
```

**Key Points:**
- `calculateOrderTotal` returns cents (integer)
- Divide by 100 to get dollars
- Multiply by 1.06 for 6% tax
- `parseFloat` and `toFixed(2)` to get 2 decimal places

### Payment Setup Flow (useEffect)

#### Guard Clause
```typescript
if (
  !order?.items?.length ||
  !selectedLocation?.location_id ||
  order?.time_requested === undefined
)
  return;
```

**Key Points:**
- Checks order has items
- Checks location is selected
- Checks `time_requested` is set (not `null` or `undefined`)
- If any fail, effect exits early

#### Async Flow Inside useEffect

**Step 1: Stripe Account ID**
```typescript
const stripeAccountId = "acct_1QsWjfFNnWO2txyN";
```

**Key Points:**
- Hardcoded to `"acct_1QsWjfFNnWO2txyN"`
- Comment shows it was previously `selectedLocation.stripe_account_id` but changed
- This matches backend's location 13 account (backend hardcodes `location_id = 13`)

**Step 2: Load Stripe Promise**
```typescript
const stripe = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLIC_KEY!, {
  stripeAccount: stripeAccountId,
});

setStripePromise(stripe);
```

**Key Points:**
- `loadStripe()` returns `Promise<Stripe | null>` (NOT awaited)
- Stores the Promise directly in state
- `Elements` component can accept a Promise and will handle it
- This is the correct Stripe Elements pattern

**Step 3: Prepare Order Data**
```typescript
const orderData = {
  ...order,
  location_id: selectedLocation.location_id,
  method_id: 2,
};
```

**Key Points:**
- Spreads entire order object
- Overwrites `location_id` with selected location's ID
- Adds `method_id: 2` (hardcoded payment method)
- Note: Backend will override `location_id` to 13 anyway (line 51 in backend)

**Step 4: Create Payment Intent**
```typescript
const response = await fetch(
  `${API_SERVICES_BASE_URL}/create-payment-intent`,
  {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      order: orderData,
    }),
  }
);

if (!response.ok) {
  const err = await response.json();
  throw new Error(err.error || `Server error: ${response.status}`);
}

const data = await response.json();

if (isMounted) {
  setClientSecret(data.clientSecret);
}
```

**Key Points:**
- Direct `fetch` call (no service abstraction)
- Error handling: checks `response.ok`, parses error JSON, throws with message
- Extracts `clientSecret` from response
- Only sets state if component still mounted (cleanup check)

### useEffect Dependencies
```typescript
}, [order, selectedLocation]);
```

**Key Points:**
- Only depends on `order` and `selectedLocation`
- These are Zustand selectors, so they're reactive
- Effect re-runs when order or location changes

### Elements Rendering
```typescript
const elementOptions: StripeElementsOptions = {
  clientSecret,
  appearance: { theme: "flat" },
};

{clientSecret && stripePromise ? (
  <Elements stripe={stripePromise} options={elementOptions}>
    <CheckoutPage amount={total} clientSecret={clientSecret} />
  </Elements>
) : (
  <div>Loading payment options...</div>
)}
```

**Key Points:**
- `Elements` receives `stripePromise` (the Promise, not resolved)
- `Elements` receives `clientSecret` in options
- Both must be truthy to render
- `CheckoutPage` receives `amount` and `clientSecret` as props

---

## CheckoutPage Component (`CheckoutPage.tsx`)

### Imports
```typescript
import { useElements, useStripe, PaymentElement } from "@stripe/react-stripe-js";
import { CartStore, LocationStore } from "@zorgo";
```

**Key Points:**
- Uses Stripe hooks: `useStripe()`, `useElements()`
- Direct store access (no hooks wrapper)

### Component State
```typescript
const stripe = useStripe();
const elements = useElements();
const [errorMessage, setErrorMessage] = useState<string>();
const [loading, setLoading] = useState(false);

const location = LocationStore((state) => state.selectedLocation);
const customer = CartStore((state) => state.workingOrder.customer);
```

**Key Points:**
- `stripe` and `elements` from Stripe hooks (provided by `Elements` wrapper)
- Direct Zustand selectors for location and customer
- Local state for error and loading

### Payment Element Options
```typescript
const paymentElementOptions: StripePaymentElementOptions = {
  layout: "accordion",
  fields: {
    billingDetails: {
      name: "auto",
      email: "auto",
    },
  },
};
```

**Key Points:**
- Accordion layout
- Auto-fills name and email from billing details
- Phone is handled separately in confirmPayment

### Payment Submission Flow

**Step 1: Guard Checks**
```typescript
if (!stripe || !elements) {
  setLoading(false);
  return;
}
```

**Step 2: Submit Elements**
```typescript
const { error: submitError } = await elements.submit();

if (submitError) {
  setErrorMessage(submitError.message);
  setLoading(false);
  return;
}
```

**Key Points:**
- `elements.submit()` validates the form
- If error, show message and stop

**Step 3: Determine Return URL**
```typescript
const baseUrl = process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL}`
  : "http://localhost:3002";
```

**Key Points:**
- Checks for Vercel production URL
- Falls back to localhost:3002

**Step 4: Confirm Payment**
```typescript
const { error } = await stripe.confirmPayment({
  elements,
  clientSecret,
  confirmParams: {
    return_url: `${baseUrl}/payment-processed?amount=${amount}`,
    payment_method_data: {
      billing_details: {
        name: customer.first_name + " " + customer.last_name,
        email: customer.email,
        phone: customer.phone.length === 11 ? `+${customer.phone}` : `+1${customer.phone}`,
      },
    },
  },
});
```

**Key Points:**
- Direct `stripe.confirmPayment()` call
- `return_url` includes amount as query param
- Billing details:
  - Name: concatenated first + last
  - Email: direct from customer
  - Phone: formatted inline
    - If 11 digits: `+${phone}` (already has country code)
    - Otherwise: `+1${phone}` (add US country code)

**Step 5: Error Handling**
```typescript
if (error) {
  setErrorMessage(error.message);
}
setLoading(false);
```

---

## Backend Flow (`create-payment-intent.ts`)

### Request Structure
```typescript
POST /create-payment-intent
Body: { order: Order }
```

### Backend Processing

**Step 1: Override Location ID**
```typescript
order.location_id = 13; // temporary so test orders don't go to production restaurant
```

**Key Points:**
- ALWAYS sets location_id to 13 (hardcoded for testing)
- Frontend sends selected location, but backend overrides it

**Step 2: Store in Redis**
```typescript
const redisKey = await storeOrderInRedis(order);
```

**Step 3: Calculate Total**
```typescript
const amount = await calculateOrderTotal(order);
```

**Key Points:**
- Backend calculates total independently
- Fetches prices from database
- Returns amount in cents

**Step 4: Get Stripe Account**
```typescript
const stripeAccountId = await getStripeAccountIdForLocation(order.location_id);
```

**Key Points:**
- Gets Stripe account for location 13
- This is `"acct_1QsWjfFNnWO2txyN"`

**Step 5: Create Payment Intent**
```typescript
const paymentIntent = await createPaymentIntent(
  Math.floor(amount),
  redisKey,
  order.location_id,
  order.method_id,
  stripeAccountId
);
```

**Key Points:**
- Creates PaymentIntent on location 13's Stripe account
- Includes Redis key in metadata
- Uses `method_id` from order

**Step 6: Return Response**
```typescript
res.json({
  clientSecret: paymentIntent.client_secret,
  amount: paymentIntent.amount,
  status: paymentIntent.status,
});
```

**Key Points:**
- Returns `clientSecret` (string)
- Returns `amount` and `status` (not used by frontend currently)

---

## Data Flow Summary

### Order Data Structure
```typescript
{
  items: OrderItem[],
  customer: Customer,
  location_id: number,
  method_id: number,
  time_requested: number,
  // ... other fields
}
```

### Customer Structure
```typescript
{
  first_name: string,
  last_name: string,
  email: string,
  phone: string, // 10 or 11 digits
}
```

### Time Requested Flow
1. User selects time in `Dropdown` component (cart page)
2. `Dropdown` calls `CartStore.setOrder({ ...order, time_requested: option })`
3. Options: `[20, 30, 45]` minutes
4. Payment page checks `order.time_requested !== undefined`

---

## Critical Implementation Details

### 1. Stripe Promise Pattern
- `loadStripe()` returns `Promise<Stripe | null>`
- Store the Promise, NOT the resolved instance
- `Elements` component accepts Promise and handles it internally
- This is the official Stripe Elements pattern

### 2. Account Matching
- Frontend hardcodes: `"acct_1QsWjfFNnWO2txyN"`
- Backend hardcodes: `location_id = 13` → gets account for location 13
- Both use the same account, ensuring PaymentIntent and Elements match

### 3. API URL Detection
- Uses `NODE_ENV` at module level
- No runtime detection needed
- Next.js sets `NODE_ENV` during build

### 4. Error Handling
- Payment page: logs errors, doesn't show to user
- CheckoutPage: shows errors to user via `errorMessage` state
- Backend: returns error in JSON format

### 5. Phone Formatting
- Logic: `phone.length === 11 ? `+${phone}` : `+1${phone}``
- Applied inline in `confirmPayment` call
- No utility function needed (but could be extracted)

### 6. Store Access Pattern
- Direct Zustand selectors: `CartStore((state) => state.workingOrder)`
- No hooks wrapper
- Reactive - component re-renders when store changes

---

## Complete Flow Diagram

```
1. User navigates to /payment
   ↓
2. PaymentPage mounts
   ↓
3. useEffect runs (if order, location, time_requested exist)
   ↓
4. Load Stripe Promise (not awaited)
   ↓
5. Store Promise in state
   ↓
6. Fetch payment intent from backend
   ↓
7. Backend: Override location_id = 13
   ↓
8. Backend: Get Stripe account for location 13
   ↓
9. Backend: Create PaymentIntent on that account
   ↓
10. Backend: Return clientSecret
   ↓
11. Store clientSecret in state
   ↓
12. Render Elements with stripePromise and clientSecret
   ↓
13. User fills payment form
   ↓
14. User clicks submit
   ↓
15. CheckoutPage: elements.submit()
   ↓
16. CheckoutPage: stripe.confirmPayment()
   ↓
17. Stripe redirects to return_url
   ↓
18. Payment processed page shows success
```

---

## Key Takeaways

1. **Stripe Promise**: Store Promise, not instance
2. **Account Matching**: Hardcode account ID to match backend location
3. **Direct Store Access**: Use Zustand selectors directly
4. **Simple API URL**: Use NODE_ENV, not runtime detection
5. **Direct fetch**: No service abstraction for payment intent
6. **Direct confirmPayment**: No service abstraction for confirmation
7. **Phone Formatting**: Inline logic (11 digits = has country code)

