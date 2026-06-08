# Null Refs with NativeWind (`jsxImportSource`)

## What's happening

`babel.config.js` sets `jsxImportSource: "nativewind"`, which replaces React's default JSX
transform with NativeWind's custom one. Every angle-bracket JSX element in the app is compiled
through NativeWind's `jsx()` function, which wraps registered components (like `TextInput`,
`KeyboardAvoidingView`) in a HOC for `className` processing.

That HOC wrapper breaks `ref` forwarding — `.current` stays `null` even after mount, even on
elements without a `className` prop.

## Where it shows up

- `ref.current?.focus()` silently does nothing (TextInput refs)
- `KeyboardAvoidingView` measures incorrectly because it uses an internal ref to compute keyboard
  offset — causes keyboard to cover content instead of pushing it up
- Any `scrollTo` / `measure` / `setNativeProps` call via ref on a wrapped component

## The fix

Use `React.createElement` instead of JSX for the specific element that needs a working ref.
`createElement` is a plain function call — `jsxImportSource` only transforms JSX syntax, so it
bypasses NativeWind's wrapper entirely.

```tsx
import { createElement } from "react";
import { TextInput } from "react-native";

// ❌ ref is null — goes through NativeWind HOC
<TextInput ref={inputRef} value={val} onChangeText={onChange} />

// ✅ ref works — bypasses jsxImportSource transform
{createElement(TextInput, { ref: inputRef, value: val, onChangeText: onChange })}
```

For components with complex JSX children (like `KeyboardAvoidingView`), pull the children into a
variable first so the `createElement` call stays readable:

```tsx
const content = (
  <>
    <Header />
    <Body />
  </>
);
return createElement(KeyboardAvoidingView, { behavior: "padding", style: { flex: 1 } }, content);
```

Any `className` on the converted element must be replaced with a `style` prop since NativeWind
won't process it. Custom colors are in `tailwind.config.js` → `theme.extend.colors`.

## Affected files (as of fix)

- `app/customer-catalog/components/inputFields.tsx` — name + phone TextInputs
- `app/customer-catalog/index.tsx` — KeyboardAvoidingView
- `app/payment/index.tsx` — KeyboardAvoidingView (PaymentMainLayout)
- `app/payment/_components/TipSelection.tsx` — custom tip TextInput
- `app/payment/_components/AmountPicker.tsx` — custom amount TextInput + KeyboardAvoidingView
- `app/payment/_components/SplitAmountPicker.tsx` — custom amount TextInput + KeyboardAvoidingView
