import React, { useRef, useEffect, useState } from "react";

import * as receiptComponents from "./ReceiptComponents/registry";
import {
  Order,
  ReceiptComponent,
  ReceiptLayout,
  ReceiptTemplate,
} from "../interfaces";
import { View, Text, InteractionManager } from "react-native";
import usePrinterStore from "../store/PrinterStore";
import ViewShot from "react-native-view-shot";
import { useGetOrderInQuestion, useGetReceiptTemplates, setReceiptReady } from "../store/PrinterStore";


export default function Receipt({
  receiptTemplate,
}: {
  receiptTemplate: ReceiptTemplate;
}) {
  const order = useGetOrderInQuestion();
  const receiptTemplates = useGetReceiptTemplates();
  const receiptRef = useRef<ViewShot>(null!);

  useEffect(() => {
    usePrinterStore.setState({ receiptRef });
  }, []);

  // Mark ready after layout settles and for each order change
  useEffect(() => {
    setReceiptReady(false);
    // reassert ref into store on order changes to avoid stale/null refs between prints
    usePrinterStore.setState({ receiptRef });
  }, [order?.order_id]);

  const handleLayout = () => {
    // wait a frame and interactions to ensure layout is stable
    requestAnimationFrame(() => {
      InteractionManager.runAfterInteractions(() => {
        setReceiptReady(true);
      });
    });
  };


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

  // Debug: Log all components in the receipt layout
  console.log('📋 All components in receipt layout:', components.map(c => ({
    layout_id: c.layout_id,
    component_id: c.component_id,
    display_order: c.display_order
  })));

  return (
    <ViewShot
      ref={receiptRef}
      style={{
        backgroundColor: "white",
        alignSelf: 'flex-start',
      }}
      options={{
        format: 'jpg',
        quality: 0.9,
        handleGLSurfaceViewOnAndroid: true,
      }}
    >
      {order && receiptTemplates.length > 0 && (
        <View collapsable={false} onLayout={handleLayout} style={{
          backgroundColor: "white",
          width: (300),
        }}>

          {/* we map through the components in the order of ReceiptLayout.display_order */}
          {components.map((receiptLayout: ReceiptLayout) => {

            const storedReceiptComponents =
              usePrinterStore.getState().receiptComponents;
            const receiptComponent = storedReceiptComponents.find(
              (component: ReceiptComponent) =>
                component.component_id === receiptLayout.component_id
            );

            // Debug logging
            console.log('🔍 Component Lookup:', {
              component_id: receiptLayout.component_id,
              component_type: receiptComponent?.component_type,
              name: receiptComponent?.name,
            });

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
              <View style={{ padding: 16, backgroundColor: '#ffcccc', width: '100%' }}>
                <Text style={{ color: 'red' }}>
                  Component not found: {receiptComponent?.name || 'Unknown'} (ID: {receiptLayout.component_id})
                </Text>
                <Text>Available component types: {Object.keys(receiptComponents).join(', ')}</Text>
                <Text>Component type from DB: {receiptComponent?.component_type}</Text>
              </View>
            );
          })}


        </View>
      )}
    </ViewShot >
  );
}
