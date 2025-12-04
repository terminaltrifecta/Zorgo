# @zorgo/website-core

**The easiest way to add restaurant ordering to your website.**

This package gives you everything you need to build a complete online ordering system for restaurants. Handle menus, shopping carts, location selection, item customization, and Stripe payments - all with a few simple React hooks and components.

## What This Package Does

Instead of building ordering functionality from scratch, `@zorgo/website-core` provides:

- 🍕 **Menu Display** - Show your restaurant's menu with categories, items, and pricing
- 🛒 **Shopping Cart** - Manage items, quantities, and order totals
- 📍 **Location Selection** - Let customers choose pickup/delivery locations
- ✏️ **Item Customization** - Handle modifications, add-ons, and special instructions
- 💳 **Payment Processing** - Integrated Stripe checkout with payment intents
- 🎨 **Flexible UI** - Use our pre-built components or build your own with our hooks

## Installation

Install the package using your preferred package manager:

```bash
npm install @zorgo/website-core
# or
pnpm add @zorgo/website-core
# or
yarn add @zorgo/website-core
```

### Required Dependencies

You'll also need to install these peer dependencies (if you haven't already):

```bash
npm install react react-dom @stripe/stripe-js @stripe/react-stripe-js
```

**Optional dependencies** (only needed if you use the built-in `Menu` component):
- `@heroui/react` - For the Menu component UI
- `iconoir-react` - For icons in the Menu component

## Getting Started

### Step 1: Get Your API Key

The only thing you need is your **Zorgo API Key** - get this from your Zorgo dashboard.

Create a `.env.local` file (or add to your existing environment variables):

```env
NEXT_PUBLIC_ZORGO_API_KEY=your_api_key_here
```

> **Note:** Make sure it starts with `NEXT_PUBLIC_` if you're using Next.js, so it's available in the browser.

**That's it!** The package automatically:
- Uses Zorgo's database (no Supabase setup needed)
- Gets Stripe configuration from Zorgo's backend (no Stripe keys needed)
- Handles all payment processing through Zorgo's infrastructure

### Step 2: Wrap Your App

The `ZorgoProvider` component initializes everything and makes Zorgo available throughout your app. Wrap your root component (or layout) with it:

```tsx
import { ZorgoProvider } from "@zorgo/website-core";

export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        <ZorgoProvider
          franchiseId={1}
          apiKey={process.env.NEXT_PUBLIC_ZORGO_API_KEY!}
        >
          {children}
        </ZorgoProvider>
      </body>
    </html>
  );
}
```

**What's happening here?**
- `franchiseId` - Your restaurant's franchise ID (usually `1` for single-location restaurants)
- `apiKey` - Your Zorgo API key for authentication
- The provider automatically validates your API key and loads your menu and locations

**Important:** If your API key is invalid, nothing will load. This is a security feature to prevent broken integrations.

### Step 3: Display Your Menu

You have two options for showing your menu:

#### Option A: Use the Built-in Menu Component (Easiest)

If you want a ready-to-use menu with accordion or grid layout:

```tsx
import { Menu } from "@zorgo/website-core";

export default function MenuPage() {
  return <Menu displayType="accordion" />;
}
```

That's it! The menu handles item selection, customization modals, and adding items to the cart automatically.

#### Option B: Build Your Own Menu (More Control)

If you want full control over the design, use the hooks to build your own:

```tsx
import { useZorgo } from "@zorgo/website-core";

export default function CustomMenuPage() {
  const zorgo = useZorgo();
  const menu = zorgo.menu; // Access menu data
  
  // Build your custom menu UI here
  return <div>{/* Your custom menu design */}</div>;
}
```

### Step 4: Build Your Cart Page

The `useCart` hook gives you everything you need to manage the shopping cart:

```tsx
import { useCart, useLocation } from "@zorgo/website-core";

export default function CartPage() {
  const { getOrder, removeItem, updateItem } = useCart();
  const { selectedLocation } = useLocation();
  
  const order = getOrder();
  const items = order.items;
  const total = order.total; // Total in cents (divide by 100 for dollars)

  return (
    <div>
      <h1>Your Cart</h1>
      
      {items.length === 0 ? (
        <p>Your cart is empty</p>
      ) : (
        <>
          {items.map((item, index) => (
            <div key={index}>
              <h3>{item.name}</h3>
              <p>${(item.price / 100).toFixed(2)}</p>
              <p>Quantity: {item.quantity}</p>
              <button onClick={() => removeItem(index)}>Remove</button>
            </div>
          ))}
          
          <div>
            <p>Subtotal: ${(total / 100).toFixed(2)}</p>
            <p>Location: {selectedLocation?.name}</p>
          </div>
        </>
      )}
    </div>
  );
}
```

**Key things to know:**
- Prices are stored in **cents** (divide by 100 to display dollars)
- `getOrder()` returns the full order object with items, customer info, and totals
- Items are stored by index, so you can remove/update specific items easily

### Step 5: Set Up Payment

The `usePayment` hook handles all the complex Stripe setup for you. It creates payment intents, loads Stripe, and gives you everything you need to render the payment form:

```tsx
import { Elements } from "@stripe/react-stripe-js";
import { usePayment } from "@zorgo/website-core";
import { CheckoutForm } from "./CheckoutForm";

export default function PaymentPage() {
  const {
    clientSecret,
    stripePromise,
    elementOptions,
    total,
    isLoading,
    error,
    isReady,
  } = usePayment({
    methodId: 2, // Payment method ID (usually 2 for card payments)
    taxRate: 0.06, // 6% tax (adjust for your location)
  });

  // Show loading state while setting up payment
  if (isLoading) {
    return <div>Loading payment options...</div>;
  }

  // Handle errors gracefully
  if (error) {
    return <div>Error: {error}</div>;
  }

  // Wait until everything is ready
  if (!isReady || !clientSecret || !elementOptions) {
    return <div>Setting up payment...</div>;
  }

  // Wrap your checkout form in Stripe's Elements provider
  return (
    <Elements stripe={stripePromise} options={elementOptions}>
      <CheckoutForm amount={total} clientSecret={clientSecret} />
    </Elements>
  );
}
```

**What's happening behind the scenes?**
- The hook automatically creates a payment intent on your backend
- It loads Stripe with the correct account (based on selected location)
- It calculates totals including tax
- It handles all the async setup so you don't have to

### Step 6: Build Your Checkout Form

The `useCheckout` hook handles form submission and payment confirmation. You just need to call it with the Stripe instances from `useStripe()` and `useElements()`:

```tsx
import { PaymentElement, useStripe, useElements } from "@stripe/react-stripe-js";
import { useCheckout, useLocation } from "@zorgo/website-core";

export function CheckoutForm({ amount, clientSecret }: { amount: number; clientSecret: string }) {
  // Get Stripe instances (must be called inside <Elements>)
  const stripe = useStripe();
  const elements = useElements();
  
  // Get checkout handler and state
  const { handleSubmit, errorMessage, loading, paymentElementOptions } = useCheckout({
    stripe,
    elements,
  });
  
  const { selectedLocation } = useLocation();

  // Build your return URL (where to redirect after payment)
  const baseUrl = process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000";

  return (
    <form
      onSubmit={(e) =>
        handleSubmit(e, `${baseUrl}/payment-processed?amount=${amount}`, clientSecret)
      }
    >
      <h2>Complete Your Payment</h2>
      
      {/* Stripe's payment form - handles card input, billing details, etc. */}
      <PaymentElement options={paymentElementOptions} />
      
      {/* Show any errors */}
      {errorMessage && <div className="error">{errorMessage}</div>}
      
      {/* Show location info */}
      <p>
        This order will be placed at the {selectedLocation?.name} location.
      </p>
      
      {/* Submit button */}
      <button type="submit" disabled={loading || !stripe}>
        {loading ? "Processing..." : `Pay $${amount.toFixed(2)}`}
      </button>
    </form>
  );
}
```

**Important notes:**
- `useStripe()` and `useElements()` must be called inside the `<Elements>` component
- The `handleSubmit` function handles form validation, payment confirmation, and redirects automatically
- Customer information (name, email, phone) is automatically pulled from the cart

## Common Use Cases

### Handling Location Selection

If you want to prompt users to select a location when they first visit:

```tsx
import { useLocationSelection } from "@zorgo/website-core";
import { LocationModal } from "./LocationModal"; // Your custom modal

export default function MenuPage() {
  const {
    locations,
    selectedLocation,
    setSelectedLocation,
    shouldShowModal,
  } = useLocationSelection(true); // true = require location

  return (
    <>
      {shouldShowModal && (
        <LocationModal
          locations={locations}
          selectedLocation={selectedLocation}
          onSelect={setSelectedLocation}
        />
      )}
      {/* Your menu content */}
    </>
  );
}
```

### Customizing Menu Items

When a user clicks "Add to Cart" on a menu item, you'll want to show a customization modal:

```tsx
import { useItemCustomization } from "@zorgo/website-core";
import { CustomizationModal } from "./CustomizationModal"; // Your custom modal

export default function MenuItem({ item }) {
  const [isOpen, setIsOpen] = useState(false);
  
  const {
    workingItem,
    handleRuleSelection,
    handleComponentSelection,
    areAllRulesValid,
    currentPrice,
    handleAddToCart,
  } = useItemCustomization(item, isOpen, (customizedItem) => {
    // This callback runs when item is added to cart
    addItem(customizedItem);
    setIsOpen(false);
  });

  return (
    <>
      <button onClick={() => setIsOpen(true)}>Add to Cart</button>
      
      {isOpen && (
        <CustomizationModal
          item={workingItem}
          price={currentPrice}
          onRuleSelect={handleRuleSelection}
          onComponentChange={handleComponentSelection}
          isValid={areAllRulesValid()}
          onAddToCart={handleAddToCart}
          onClose={() => setIsOpen(false)}
        />
      )}
    </>
  );
}
```

## API Reference

### Components

#### `ZorgoProvider`

The root provider that initializes Zorgo. Wrap your app with this component.

**Props:**
- `franchiseId: number` - Your franchise ID (usually `1`)
- `apiKey: string` - Your Zorgo API key (required)
- `children: ReactNode` - Your app content

**What it does:**
- Validates your API key (fails fast if invalid)
- Loads your menu and locations
- Provides Zorgo context to all child components

#### `Menu`

Pre-built menu component with accordion or grid layout.

**Props:**
- `displayType?: "accordion" | "grid"` - How to display the menu (default: `"accordion"`)
- `theme?: MenuTheme` - Custom theme object (optional)

### Hooks

#### `useZorgo()`

Get the Zorgo instance. Use this if you need direct access to menu data or services.

```tsx
const zorgo = useZorgo();
const menuData = zorgo.menu; // Access raw menu data
```

#### `useCart()`

Manage the shopping cart.

**Returns:**
- `getOrder(): Order` - Get the full order object (items, customer, totals, etc.)
- `addItem(item: OrderItem)` - Add an item to the cart
- `removeItem(index: number)` - Remove item by index
- `updateItem(item: OrderItem, index: number)` - Update an existing item
- `setCustomer(customer: Customer)` - Set customer information
- `setTimeRequested(minutes: number)` - Set pickup/delivery time in minutes from now
- `resetCart()` - Clear everything

**Example:**
```tsx
const { addItem, getOrder, setCustomer } = useCart();

// Add an item
addItem({
  menu_item_id: 123,
  name: "Burger",
  price: 1299, // $12.99 in cents
  quantity: 1,
  // ... other item properties
});

// Set customer info
setCustomer({
  first_name: "John",
  last_name: "Doe",
  email: "john@example.com",
  phone: "15551234567",
});
```

#### `useLocation()`

Manage location selection.

**Returns:**
- `locations: Location[]` - All available locations
- `selectedLocation: Location | null` - Currently selected location
- `setSelectedLocation(location: Location)` - Change the selected location
- `loadLocations()` - Reload locations from the API

#### `useLocationSelection(requireLocation?: boolean)`

Hook for location selection logic. Use this when building your own location modal.

**Parameters:**
- `requireLocation?: boolean` - If `true`, `shouldShowModal` will be `true` when no location is selected

**Returns:**
- `locations: Location[]` - Available locations
- `selectedLocation: Location | null` - Selected location
- `setSelectedLocation(location: Location)` - Set location
- `shouldShowModal: boolean` - Whether to show the location modal

#### `useItemCustomization(item, isOpen, onAddToCart)`

Hook for item customization logic. Use this when building your own customization modal.

**Parameters:**
- `item: MenuItem | null` - The menu item being customized
- `isOpen: boolean` - Whether the customization modal is open
- `onAddToCart: (item: OrderItem) => void` - Callback when item is added to cart

**Returns:**
- `workingItem: OrderItem | null` - The item being customized (with current selections)
- `handleRuleSelection(ruleId, component?, ruleItem?)` - Handle rule selection (required/optional rules)
- `handleComponentSelection(componentIndex, quantity)` - Change component quantity
- `areAllRulesValid(): boolean` - Check if all required rules are satisfied
- `getRuleValidationMessage(rule): string | null` - Get validation error message for a rule
- `handleAddToCart(): OrderItem | null` - Add the customized item to cart (returns null if invalid)
- `currentPrice: number` - Current item price in cents (includes modifications)

#### `usePayment(config)`

Set up Stripe payment. Handles payment intent creation and Stripe initialization.

**Config:**
- `methodId?: number` - Payment method ID (default: `2`)
- `taxRate?: number` - Tax rate as decimal (default: `0.06` for 6%)
- `fallbackStripeAccountId?: string` - Fallback Stripe account ID if location doesn't have one (for testing only)

**Note:** The Stripe publishable key and account ID are automatically retrieved from Zorgo's backend based on the selected location. You don't need to provide any Stripe credentials.

**Returns:**
- `clientSecret: string | null` - Payment intent client secret
- `stripePromise: Promise<Stripe> | null` - Stripe instance promise (pass to `<Elements>`)
- `elementOptions: StripeElementsOptions | null` - Options for Stripe Elements
- `total: number` - Total amount including tax (in dollars, not cents)
- `isLoading: boolean` - Whether payment is being set up
- `error: string | null` - Error message if setup failed
- `isReady: boolean` - Whether payment is ready to use

#### `useCheckout({ stripe, elements })`

Handle checkout form submission and payment confirmation.

**Parameters:**
- `stripe: Stripe | null` - From `useStripe()` hook (must be inside `<Elements>`)
- `elements: StripeElements | null` - From `useElements()` hook (must be inside `<Elements>`)

**Returns:**
- `handleSubmit(event, returnUrl, clientSecret)` - Submit handler
  - `event: React.FormEvent<HTMLFormElement>` - Form submit event
  - `returnUrl: string` - Where to redirect after payment
  - `clientSecret: string` - Payment intent client secret
- `errorMessage: string | null` - Error message if payment failed
- `loading: boolean` - Whether payment is processing
- `paymentElementOptions` - Options for `<PaymentElement>` component

### Utilities

#### `calculateOrderTotal(order: Order): number`

Calculate the total price of an order in cents.

```tsx
import { calculateOrderTotal } from "@zorgo/website-core";

const order = getOrder();
const totalInCents = calculateOrderTotal(order);
const totalInDollars = totalInCents / 100;
```

#### `calculateItemPrice(item: OrderItem): number`

Calculate the price of a single item (including modifications) in cents.

## Configuration

### API Base URL

The package automatically detects your environment and uses the correct API URL:

- **Development** (`NODE_ENV !== "production"` or `localhost`): `http://localhost:4000`
- **Production**: `https://api.zorgotech.com`

You don't need to configure this - it's handled automatically.

### Stripe Configuration

The package automatically handles all Stripe configuration:

- **Stripe Publishable Key**: Retrieved from Zorgo's backend API (`/stripe-config` endpoint)
- **Stripe Account ID**: Retrieved from the location's `stripe_account_id` column in Zorgo's database
- **Payment Intents**: Created through Zorgo's backend API

Each location can have its own Stripe account (for multi-location restaurants using Stripe Connect). If a location doesn't have a Stripe account configured, you can provide a `fallbackStripeAccountId` in the `usePayment` config for testing purposes.

## TypeScript Support

All types are exported from the package:

```tsx
import type {
  MenuItem,
  OrderItem,
  Order,
  Customer,
  Location,
  Category,
  Component,
  Rule,
  // ... and more
} from "@zorgo/website-core";
```

## Troubleshooting

### "API key validation failed"

- Check that your `NEXT_PUBLIC_ZORGO_API_KEY` is correct
- Make sure the environment variable is actually loaded (check with `console.log(process.env.NEXT_PUBLIC_ZORGO_API_KEY)`)
- If using Next.js, restart your dev server after adding environment variables

### "Could not find Elements context"

- Make sure you're calling `useStripe()` and `useElements()` inside a component that's wrapped in `<Elements>`
- Don't call `useCheckout` before Elements is ready - wait for `isReady` from `usePayment`

### Payment not working

- Verify your Stripe publishable key is correct
- Check that the selected location has a `stripe_location_id` (or provide a `fallbackStripeAccountId`)
- Make sure your backend is running and accessible (for payment intent creation)

### Menu not loading

- Check browser console for errors
- Verify your API key is valid
- Make sure you're calling `initMenu()` (handled automatically by `ZorgoProvider`)

## Examples

For a complete, working example, check out the `apps/restaurants/amigosstreettacos` directory in this repository. It shows:

- Custom menu implementation with accordion layout
- Location selection modal
- Item customization modal
- Shopping cart page
- Payment page with Stripe integration
- Order confirmation page

## Need Help?

If you run into issues or have questions:

1. Check the examples in `apps/restaurants/amigosstreettacos`
2. Review the API reference above
3. Check browser console for error messages
4. Verify all environment variables are set correctly

---

**Happy coding! 🍕**
