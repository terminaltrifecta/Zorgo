import React, { useRef, useEffect, useState } from "react";

import * as receiptComponents from "./receiptComponents/registry";
import {
  Order,
  ReceiptComponent,
  ReceiptLayout,
  ReceiptTemplate,
} from "../interfaces";
import { View, Text } from "react-native";
import usePrinterStore, { useGetScaleFactor } from "../store/PrinterStore";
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

  const scaleFactor = useGetScaleFactor();
  useEffect(() => {
    usePrinterStore.setState({ receiptRef });
  }, []);

  // Mark as ready after a short delay to ensure rendering is complete
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsReady(true);
      usePrinterStore.getState().setReceiptReady(true);
    }, 2000);
    // this is the second issue that I have changed, I don't know who thought it would be a good idea to 
    // have a 300 milisecond delay on a shit tablet that will for sure take longer than 300 miliseconds to render
    // over 20 items with modifications.
    // so I changed it to 2000 miliseconds, which is a lot, but it's better than 300.

    return () => clearTimeout(timer);
  }, [order, receiptTemplate]);

  // Reset ready state when order or template changes
  useEffect(() => {
    setIsReady(false);
    usePrinterStore.getState().setReceiptReady(false);
  }, [order, receiptTemplate]);


  if (!receiptTemplate.receipt_layout) {
    console.error("Receipt template missing receipt_layout");
    return (
      <View style={{ padding: 20, backgroundColor: "white" }}>
        <Text>Error: Receipt template missing layout data</Text>
        <Text>Template structure: {JSON.stringify(receiptTemplate)}</Text>
      </View>
    );
  }


  const components = receiptTemplate.receipt_layout.sort(
    (a, b) => a.display_order - b.display_order
  );


  // Filter components - only render specific components as requested
  const allowedComponentIds = [3, 4, 5, 6];
  const filteredComponents = components.filter(component =>
    allowedComponentIds.includes(component.component_id)
  );

  // Calculate the actual width based on printer settings (same as in printer.ts)


  // Option 1: Scale factor to make receipt smaller (0.8 = 80% of original size)
  // Option 2: Alternative - set a maximum width constraint
  // const maxReceiptWidth = Math.min(printerWidth, 500); // Cap at 500px max

  return (
    <ViewShot
      ref={receiptRef}
      style={{
        backgroundColor: "white",
        alignSelf: 'flex-start',
        position: "absolute",
        left: -5000,
        transform: [{ scale: scaleFactor }],
      }}
      options={{
        format: 'jpg',
        quality: 0.9,
        handleGLSurfaceViewOnAndroid: true,
        // useRenderInContext: true,
        // the thing above me is known to be a problem and can truncate images that exceed certain heights, so I commented it out 
        // - Aiden
      }}
    >
      <View collapsable={false} style={{
        backgroundColor: "white",
        width: (printerWidth), // Keep original width for content layout
      }}>

        {/* we map through the filtered components in the order of ReceiptLayout.display_order */}
        {filteredComponents.map((receiptLayout: ReceiptLayout) => {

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
            <View key={receiptLayout.layout_id} style={{ width: '100%' }}>
              <Component
                order={order}
                layout={receiptLayout}
                component={receiptComponent}
              />
            </View>
          ) : (
            <View style={{ padding: 16, backgroundColor: '#ffcccc', width: '100%', maxWidth: printerWidth }}>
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
    </ViewShot >
  );
}
