import React, { useRef, useEffect, useState } from "react";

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
  const [isReady, setIsReady] = useState(false);

  // on mount, set the receipt ref in the store to this one
  useEffect(() => {
    usePrinterStore.setState({ receiptRef });
  }, []);

  // Mark as ready after a short delay to ensure rendering is complete
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsReady(true);
      usePrinterStore.getState().setReceiptReady(true);
      console.log("Receipt component is ready for capture");
    }, 300);

    return () => clearTimeout(timer);
  }, [order, receiptTemplate]);

  // Reset ready state when order or template changes
  useEffect(() => {
    setIsReady(false);
    usePrinterStore.getState().setReceiptReady(false);
  }, [order, receiptTemplate]);

  console.log("=== DEBUG: Receipt ===");
  console.log("receiptTemplate:", receiptTemplate);
  console.log("order:", order);

  if (!receiptTemplate) {
    console.error("Receipt template is null or undefined");
    return (
      <View style={{ padding: 20, backgroundColor: "white" }}>
        <Text>Error: No receipt template available</Text>
        <Text>receiptTemplates from store: {JSON.stringify(receiptTemplates)}</Text>
      </View>
    );
  }

  if (!receiptTemplate.receipt_layout) {
    console.error("Receipt template missing receipt_layout");
    console.log("Available keys in receiptTemplate:", Object.keys(receiptTemplate));
    return (
      <View style={{ padding: 20, backgroundColor: "white" }}>
        <Text>Error: Receipt template missing layout data</Text>
        <Text>Template structure: {JSON.stringify(receiptTemplate)}</Text>
      </View>
    );
  }

  console.log("receiptTemplate.receipt_layout:", receiptTemplate.receipt_layout);

  const components = receiptTemplate.receipt_layout.sort(
    (a, b) => a.display_order - b.display_order
  );

  console.log("Sorted components:", components);
  console.log("Number of components to render:", components.length);

  return (
    <ViewShot
      ref={receiptRef}
      style={{
        backgroundColor: "white",
        width: printerWidth,
        // Remove absolute positioning and full-screen constraints
        alignSelf: 'flex-start'
      }}
      options={{
        format: 'jpg',
        quality: 0.9,
        width: printerWidth,
        handleGLSurfaceViewOnAndroid: true,
        useRenderInContext: true,
      }}
    >
      <View collapsable={false} style={{
        backgroundColor: "white",
        width: printerWidth,
        minHeight: 100, // Ensure minimum height for proper layout
      }}>
        {/* Debug header to test basic text rendering */}
        <View style={{ padding: 8, borderBottomWidth: 1, borderBottomColor: '#ccc' }}>
          <Text style={{ fontSize: 12, color: '#666', textAlign: 'center' }}>
            RECEIPT DEBUG - Order ID: {order?.order_id || 'N/A'}
          </Text>
        </View>

        {/* Debug: Show what we have */}
        <View style={{ padding: 8, backgroundColor: '#e0e0e0' }}>
          <Text style={{ fontSize: 10, color: '#666' }}>
            Components to render: {components.length}
          </Text>
          <Text style={{ fontSize: 10, color: '#666' }}>
            Available component types: {Object.keys(receiptComponents).join(', ')}
          </Text>
          <Text style={{ fontSize: 10, color: '#666' }}>
            Receipt components loaded: {receiptComponents ? 'Components loaded' : 'No components'}
          </Text>
        </View>

        {/* Test: Try to render a simple hardcoded component first */}
        <View style={{ padding: 8, backgroundColor: '#ffffcc', marginBottom: 8 }}>
          <Text style={{ fontSize: 14, fontWeight: 'bold' }}>
            HARDCODED TEST COMPONENT - If you see this, basic rendering works
          </Text>
          <Text>Order ID: {order?.order_id}</Text>
          <Text>Items count: {order?.items?.length || 0}</Text>
        </View>

        {/* we map through the components in the order of ReceiptLayout.display_order */}
        {components.map((receiptLayout: ReceiptLayout) => {
          console.log("=== RENDERING COMPONENT ===");
          console.log("receiptLayout:", receiptLayout);

          const storedReceiptComponents =
            usePrinterStore.getState().receiptComponents;
          const receiptComponent = storedReceiptComponents.find(
            (component: ReceiptComponent) =>
              component.component_id === receiptLayout.component_id
          );

          console.log("storedReceiptComponents length:", storedReceiptComponents.length);
          console.log("Looking for component_id:", receiptLayout.component_id);
          console.log("Found receiptComponent:", receiptComponent);

          // next, we fetch the component from the registry using the component_type as the key
          const Component =
            receiptComponent &&
            receiptComponents[
            receiptComponent.component_type as keyof typeof receiptComponents
            ];

          console.log("=== COMPONENT DEBUG ===");
          console.log("receiptComponent:", receiptComponent);
          console.log("component_type:", receiptComponent?.component_type);
          console.log("available components:", Object.keys(receiptComponents));
          console.log("Component found:", !!Component);

          // finally, we either return the component or an indication that it could not render
          return Component ? (
            <View key={receiptLayout.layout_id} style={{ width: '100%' }}>
              <Component
                order={order}
                layout={receiptLayout}
                component={receiptComponent}
              />
            </View>
          ) : (
            <View style={{ width: '100%', padding: 16, backgroundColor: '#ffcccc' }}>
              <Text style={{ color: 'red' }}>
                Component not found: {receiptComponent?.name || 'Unknown'} (ID: {receiptLayout.component_id})
              </Text>
              <Text>Available component types: {Object.keys(receiptComponents).join(', ')}</Text>
              <Text>Component type from DB: {receiptComponent?.component_type}</Text>
            </View>
          );
        })}

        {/* Visual indicator that receipt is ready for capture */}
        {!isReady && (
          <View style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(255,255,255,0.9)',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 1000,
          }}>
            <Text style={{ color: 'black', fontSize: 12, fontWeight: 'bold' }}>Rendering...</Text>
          </View>
        )}
      </View>
    </ViewShot>
  );
}
