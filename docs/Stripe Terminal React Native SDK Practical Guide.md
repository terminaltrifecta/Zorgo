<img src="https://r2cdn.perplexity.ai/pplx-full-logo-primary-dark%402x.png" class="logo" width="120"/>

# Stripe Terminal React Native SDK: Practical Integration Guide

This guide documents only the relevant objects, functions, parameters, and subtle tips for:

- Initializing the SDK
- Discovering real and simulated readers
- Connecting to readers
- Running simulated payment events with test cards (e.g., 4242 4242 4242 4242)
- Sending payments to a physical connected reader
- Optimizing connection speed by serializing the reader ID


## 1. SDK Initialization

### StripeTerminalProvider

Wrap your app with `StripeTerminalProvider` and provide a `tokenProvider` function that fetches a connection token from your backend.

```jsx
import { StripeTerminalProvider } from '@stripe/stripe-terminal-react-native';

function Root() {
  const fetchTokenProvider = async () => {
    const response = await fetch(`${API_URL}/connection_token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    const { secret } = await response.json();
    return secret;
  };

  return (
    <StripeTerminalProvider logLevel="verbose" tokenProvider={fetchTokenProvider}>
      <App />
    </StripeTerminalProvider>
  );
}
```

- **logLevel**: `"verbose"` is helpful for development and debugging.
- **tokenProvider**: Async function returning a connection token from your backend[^1][^2][^3].


### initialize

Call `initialize` from a component nested inside `StripeTerminalProvider`.

```jsx
import { useStripeTerminal } from '@stripe/stripe-terminal-react-native';

function App() {
  const { initialize } = useStripeTerminal();

  useEffect(() => {
    initialize();
  }, [initialize]);

  return <View />;
}
```

- **Tip:** Always call `initialize` before performing any Terminal operations[^1][^2][^3].


## 2. Discovering Readers

### discoverReaders

Discovers available readers (real or simulated) based on the method and options.

**Signature:**

```js
const { error, readers } = await discoverReaders({
  discoveryMethod: 'bluetoothScan' | 'internet' | 'localMobile',
  simulated: boolean,        // true for simulated reader
  location?: string,         // location ID for scoping search (required for some methods)
});
```

**Parameters:**

- **discoveryMethod**: `'bluetoothScan'`, `'internet'`, or `'localMobile'`
- **simulated**: `true` for simulated readers, `false` for real hardware
- **location**: (optional) Stripe Location ID for scoping (required for some methods)

**Example:**

```js
const { discoverReaders, discoveredReaders } = useStripeTerminal({
  onUpdateDiscoveredReaders: (readers) => {
    // Handle discovered readers
  },
});

useEffect(() => {
  discoverReaders({
    discoveryMethod: 'bluetoothScan',
    simulated: true, // Use false for real hardware
  });
}, []);
```

- **Tip:** For simulated readers, you can omit the real location or use the mock location provided[^4][^5][^6].

**Error Handling:**

- If `error` is populated, display or log it and retry if necessary.
- If the SDK is busy, ensure you call `cancelDiscovering` and `disconnectReader` before retrying[^5].


## 3. Connecting to a Reader

### connectReader

Connects to a discovered reader.

**Signature:**

```js
const { reader, error } = await connectReader({
  reader: discoveredReader,    // Reader object from discoverReaders
  locationId: string,          // Required for some readers
}, connectionType);
```

**Parameters:**

- **reader**: The Reader object returned from discovery
- **locationId**: Required for some connection types (e.g., simulated, TapToPay)
- **connectionType**: `'bluetooth'`, `'internet'`, etc.

**Example:**

```js
const { connectReader, discoveredReaders } = useStripeTerminal();

const handleConnect = async () => {
  const { reader, error } = await connectReader({
    reader: discoveredReaders[^0],
    locationId: discoveredReaders[^0].locationId, // Required for simulated
  }, 'bluetooth');
  if (error) {
    // Handle error
  } else {
    // Reader connected
  }
};
```

- **Tip:** For simulated readers, always provide the mock `locationId`[^4][^6].
- **Tip:** If connecting to a reader fails due to it being in use, use the `failIfInUse` option for less disruptive connections in shared environments[^7].


## 4. Simulated Payment Events

### setSimulatedCard

Set the test card to be used for the next simulated payment (e.g., Visa: 4242 4242 4242 4242).

**Signature:**

```js
const { error } = await setSimulatedCard('4242424242424242');
```

**Parameters:**

- **cardNumber**: Test card number string

**Example:**

```js
await setSimulatedCard('4242424242424242');
```

- **Tip:** Call this before collecting payment method to simulate different card brands or error scenarios[^4][^8].


## 5. Collecting and Confirming Payments

### Payment Flow

**Step 1:** Create a PaymentIntent on your backend and return its client secret.

**Step 2:** Collect payment method from the reader.

```js
const { collectPaymentMethod, confirmPaymentIntent } = useStripeTerminal();

const handlePayment = async (paymentIntentClientSecret) => {
  // Collect payment method
  const { paymentIntent, error: collectError } = await collectPaymentMethod(paymentIntentClientSecret);
  if (collectError) {
    // Handle error
    return;
  }

  // Confirm payment
  const { paymentIntent: confirmedIntent, error: confirmError } = await confirmPaymentIntent(paymentIntentClientSecret);
  if (confirmError) {
    // Handle error
    return;
  }

  // Payment successful
};
```

- **collectPaymentMethod**: Prompts user to present card to the reader.
- **confirmPaymentIntent**: Confirms and processes the payment[^1][^2][^3].


## 6. Sending Payment to a Physical Reader

The flow for physical readers is the same as for simulated, except:

- Use `simulated: false` in discovery.
- Supply the correct `locationId` for the physical reader.
- Use the actual reader object from discovery.

**Tip:** Physical readers must be registered and assigned to a Stripe Location via the Dashboard or API before discovery[^7][^9].

## 7. Optimizing Reader Connection with Redux

### Serializing Reader ID

- **Tip:** Store the selected reader's ID in Redux (or other state persistence) after a successful connection.
- On subsequent app launches, use this ID to prioritize or auto-select the previously connected reader, reducing connection time.
- Only store serializable properties (e.g., `reader.id`, `reader.label`), not the full Reader object, to avoid Redux serialization errors[^6][^10].

**Example:**

```js
// After connecting
dispatch(setLastConnectedReaderId(reader.id));

// On app launch/discovery
const lastReaderId = useSelector(state => state.reader.lastConnectedId);
const preferredReader = discoveredReaders.find(r => r.id === lastReaderId);
if (preferredReader) {
  await connectReader({ reader: preferredReader, locationId: preferredReader.locationId }, 'bluetooth');
}
```

- **Tip:** Never store the full Reader object in Redux; only store primitive values for serialization[^6][^10].


## 8. Subtle Tips \& Common Pitfalls

- Always call `initialize` after wrapping your app in `StripeTerminalProvider`.
- For simulated readers, always set `simulated: true` in discovery and provide the mock location ID.
- If you get "SDK is busy" errors, ensure you call `cancelDiscovering` and `disconnectReader` before retrying discovery or connection[^5].
- Only one SDK instance can connect to a reader at a time. Use the `failIfInUse` flag for connection calls in multi-app environments[^7].
- Use Stripe's test cards for simulated payments. For example, Visa: `4242 4242 4242 4242`[^4][^8].


## References

- Stripe Documentation: [SDK API Reference][^11], [Setup Integration][^1], [Connect Reader][^7][^4], [Testing][^8]
- Example code and subtle tips from [GitHub Issues][^5][^6][^10] and [README][^2][^3].

**This documentation is focused on the most relevant and practical integration points for Stripe Terminal in React Native, with actionable examples and subtle tips for robust development.**

<div style="text-align: center">⁂</div>

[^1]: https://docs.stripe.com/terminal/payments/setup-integration?terminal-sdk-platform=react-native

[^2]: https://github.com/stripe/stripe-terminal-react-native/blob/main/README.md

[^3]: https://www.npmjs.com/package/@stripe/stripe-terminal-react-native

[^4]: https://docs.stripe.com/terminal/payments/connect-reader?terminal-sdk-platform=react-native\&reader-type=simulated

[^5]: https://github.com/stripe/stripe-terminal-react-native/issues/879

[^6]: https://github.com/stripe/stripe-terminal-react-native/issues/680

[^7]: https://docs.stripe.com/terminal/payments/connect-reader?terminal-sdk-platform=react-native\&reader-type=internet

[^8]: https://docs.stripe.com/terminal/references/testing

[^9]: https://www.youtube.com/watch?v=h1jft5TppT4

[^10]: https://docs.stripe.com/terminal/mobile-readers

[^11]: https://stackoverflow.com/questions/63530587/how-to-change-test-stripe-payments-to-live-stripe-payments-in-react-native

[^12]: https://stripe.dev/stripe-terminal-react-native/api-reference/index.html

[^13]: https://github.com/stripe/stripe-terminal-react-native

[^14]: https://docs.stripe.com/sdks/react-native

[^15]: https://docs.stripe.com/terminal/payments/setup-reader

[^16]: https://github.com/stripe/stripe-terminal-react-native/issues/589

[^17]: https://stackoverflow.com/questions/61704805/getting-an-error-a-non-serializable-value-was-detected-in-the-state-when-using

[^18]: https://stripe.dev/stripe-terminal-android/core/com.stripe.stripeterminal/-terminal/connect-reader.html

[^19]: https://github.com/stripe/stripe-terminal-react-native/issues/659

[^20]: https://docs.stripe.com/testing

