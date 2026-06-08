import { createElement, forwardRef } from "react";
import { ScrollView, type ScrollViewProps } from "react-native";

/**
 * A drop-in `ScrollView` whose `ref` survives NativeWind's `jsxImportSource`
 * transform (which otherwise wraps elements in a HOC that nulls out refs — see
 * `docs/code-tips/bugs/null-refs-nativewind.md`).
 *
 * Rendering the `ScrollView` via `React.createElement` bypasses the transform, so
 * `scrollTo` / `scrollToOffset` work. This is the seam used by virtualized lists:
 * pass it to a list's `renderScrollComponent` so the list's imperative
 * `scrollToIndex` / `scrollToOffset` reach a non-wrapped inner scroll view.
 *
 * - FlashList (v2): `renderScrollComponent={NativeWindScrollView}` (component form).
 * - RN FlatList / VirtualizedList: render-fn form,
 *   `renderScrollComponent={(props) => createElement(NativeWindScrollView, props)}`.
 */
const NativeWindScrollView = forwardRef<ScrollView, ScrollViewProps>(
    function NativeWindScrollView(props, ref) {
        return createElement(ScrollView, { ...props, ref });
    },
);

export default NativeWindScrollView;
