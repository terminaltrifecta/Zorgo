import React, { useRef, useEffect } from "react";

import * as receiptComponents from "./receiptComponents/registry";
import {
  Order,
  ReceiptComponent,
  ReceiptLayout,
  ReceiptTemplate,
} from "../config/interfaces";
import { View, Text } from "react-native";
import usePrinterStore from "../store/slices/printer";
import ViewShot from "react-native-view-shot";

export default function Receipt({
  order,
  receiptTemplate,
}: {
  order: Order;
  receiptTemplate: ReceiptTemplate;
}) {
  const receiptRef = useRef<ViewShot>(null!);
  const printerWidth = usePrinterStore((s) => s.printerWidth);

  // on mount, set the receipt ref in the store to this one
  useEffect(() => {
    usePrinterStore.setState({ receiptRef });
  }, []);

  console.log("=== DEBUG: Receipt ===");
  console.log("receiptTemplate:", receiptTemplate);

  console.log("receiptTemplate.receipt_layout:", receiptTemplate.receipt_layout);

  const components = receiptTemplate.receipt_layout.sort(
    (a, b) => a.display_order - b.display_order
  );

  return (
    <ViewShot
      ref={receiptRef}
      style={{ position: "absolute", left: -9999, top: -9999, width: printerWidth, backgroundColor: "white" }}
    >
      <View>
        {/* we map through the components in the order of ReceiptLayout.display_order */}
        {components.map((receiptLayout: ReceiptLayout) => {
          const storedReceiptComponents =
            usePrinterStore.getState().receiptComponents;
          const receiptComponent = storedReceiptComponents.find(
            (component: ReceiptComponent) =>
              component.component_id === receiptLayout.component_id
          );

          // next, we fetch the component from the registry using the component_type as the key
          const Component =
            receiptComponent &&
            receiptComponents[
            receiptComponent.component_type as keyof typeof receiptComponents
            ];

          // finally, we either return the component or an indication that it could not render
          return Component ? (
            <Component
              key={receiptLayout.layout_id}
              order={order}
              layout={receiptLayout}
              component={receiptComponent}
            />
          ) : (
            <Text>
              Component {receiptComponent?.name} is not a valid entry.
            </Text>
          );
        })}
      </View>
    </ViewShot>
  );
}
