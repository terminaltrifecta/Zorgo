# KeyboardAvoidingView in Zorgo POS

Three things must be true simultaneously or it silently breaks.

## 1. Use `createElement` — never JSX

`jsxImportSource: "nativewind"` in `babel.config.js` wraps every JSX element through NativeWind's
HOC, which breaks KAV's internal `measure()` call. Use `React.createElement` to bypass it:

```tsx
import { createElement } from "react";
import { KeyboardAvoidingView } from "react-native";

// ❌ broken — NativeWind HOC intercepts, measure() returns null
<KeyboardAvoidingView behavior="position" />

// ✅ works — bypasses jsxImportSource transform
createElement(KeyboardAvoidingView, { behavior: "position", ... }, children)
```

## 2. Use `behavior: "position"` for bottom-anchored elements

- `padding` — adds space below content. Useless if nothing is below the KAV.
- `height` — shrinks the KAV. Clips content.
- `position` — applies a transform to lift the component upward. ✅ correct for footers.

## 3. Set `keyboardVerticalOffset` to the safe area bottom inset

`edgeToEdgeEnabled: true` in `app.json` means KAV measures keyboard height from the absolute
bottom of the screen (behind the nav bar). SafeAreaView already pushes content above the nav bar,
so without the offset KAV over-compensates by one nav bar height.

```tsx
import { useSafeAreaInsets } from "react-native-safe-area-context";

const { bottom } = useSafeAreaInsets();

return createElement(
  KeyboardAvoidingView,
  { behavior: "position", keyboardVerticalOffset: bottom, style: { ... } },
  children,
);
```

## Reference implementation

`apps/zorgo_pos/app/customer-catalog/components/catalogFooter.tsx`
