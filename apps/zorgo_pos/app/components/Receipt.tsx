import React from "react";

import * as receiptComponents from "./receiptComponents/registry";
import {
  Order,
  ReceiptComponent,
  ReceiptLayout,
  ReceiptTemplate,
} from "../config/interfaces";
import { View, Text } from "react-native";
import usePrinterStore from "../store/slices/printer";

export default function Receipt({
  order,
  receiptTemplate,
}: {
  order: Order;
  receiptTemplate: ReceiptTemplate;
}) {

  const components = receiptTemplate.components.sort(
    (a, b) => a.display_order - b.display_order
  );

  return (
    <View>
      {/* we map through the components in the order of ReceiptLayout.display_order */}
      {components.map((receiptLayout: ReceiptLayout) => {
        const storedReceiptComponents = usePrinterStore.getState().receiptComponents;
        const receiptComponent = storedReceiptComponents.find(
          (component: ReceiptComponent) =>
            component.component_id === receiptLayout.component_id
        );

        // get component from imported registry
        const Component = receiptComponent && receiptComponents[
            receiptComponent.component_type as keyof typeof receiptComponents
          ];

        return Component ? (
          <Component key={receiptLayout.layout_id} order={order} />
        ) : null;
      })}
    </View>
  );
}
