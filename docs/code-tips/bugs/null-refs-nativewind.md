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

## Virtualized lists (`FlatList` / `FlashList`): the ref alone is not enough

`createElement` on a **host** scrollable (`ScrollView`) restores its ref and `scrollTo`. But for
virtualized lists this is only half the fix. `createElement(FlatList, { ref })` /
`createElement(FlashList, { ref })` does give you a working ref to the *list instance*, yet calling
`scrollToOffset` / `scrollToIndex` / `scrollToLocation` on it still silently no-ops. That's because
the list delegates those imperative calls to an **internal scroll view**, and that inner scroll
view is still going through NativeWind's wrapper (its ref is null), so the actual scroll never
happens.

The fix is to hand the list a non-wrapped inner scroll view through `renderScrollComponent`, where
the `ScrollView` is created with `React.createElement`:

- **FlashList (v2)** — `renderScrollComponent` takes a **component type**
  (`React.ComponentType<ScrollViewProps>`):

  ```tsx
  {createElement(FlashList, {
    ref: listRef,                      // still needed: gives a working ref to the list
    renderScrollComponent: NativeWindScrollView,  // unwraps the inner scroll view
    /* ...data, renderItem, etc. */
  })}
  ```

- **RN `FlatList` / `VirtualizedList`** — `renderScrollComponent` takes the **render-function**
  form:

  ```tsx
  {createElement(FlatList, {
    ref: listRef,
    renderScrollComponent: (props) => createElement(NativeWindScrollView, props),
    /* ...data, renderItem, etc. */
  })}
  ```

Use the shared helper `packages/zorgo/native/components/NativeWindScrollView.tsx` (a
`forwardRef<ScrollView, ScrollViewProps>` that returns `createElement(ScrollView, { ...props, ref })`)
for both cases instead of re-rolling the seam each time. With this in place, both
`listRef.current.scrollToIndex(...)` and `scrollToOffset(...)` work, and virtualization is preserved.

> Note: `scrollToIndex` on a horizontal `FlatList` can still throw if the target index hasn't been
> measured yet — keep an `onScrollToIndexFailed` fallback (e.g. `scrollToOffset` by an approximate
> offset) and a range guard.

## Affected files (as of fix)

- `app/customer-catalog/components/inputFields.tsx` — name + phone TextInputs
- `app/customer-catalog/index.tsx` — KeyboardAvoidingView
- `app/payment/index.tsx` — KeyboardAvoidingView (PaymentMainLayout)
- `app/payment/_components/TipSelection.tsx` — custom tip TextInput
- `app/payment/_components/AmountPicker.tsx` — custom amount TextInput + KeyboardAvoidingView
- `app/payment/_components/SplitAmountPicker.tsx` — custom amount TextInput + KeyboardAvoidingView
- `packages/zorgo/native/components/NativeWindScrollView.tsx` — shared `renderScrollComponent` seam
- `app/(tabs)/menu/components/Items.tsx` — menu `FlashList` (`renderScrollComponent`, component form)
- `app/(tabs)/menu/components/Search.tsx` — category strip `FlatList` (`renderScrollComponent`, render-fn form)
