import React, { useRef, useEffect } from "react";

import * as receiptComponents from "./ReceiptComponents/registry";
import {
  ReceiptComponent,
  ReceiptLayout,
  ReceiptTemplate,
  Order,
} from "../../universal/interfaces";
import { View, Text, InteractionManager } from "react-native";
import usePrinterStore from "../store/PrinterStore";
import ViewShot from "react-native-view-shot";
import { useGetReceiptTemplates, setReceiptReady } from "../store/PrinterStore";

// props for the receipt component
interface ReceiptProps {
  receiptTemplate: ReceiptTemplate;
  order?: Order | null;
}


export default function Receipt({
  receiptTemplate,
  order,
}: ReceiptProps) {
  const receiptTemplates = useGetReceiptTemplates();
  const receiptRef = useRef<ViewShot>(null!);

  // keep ref in store for printer capture and clear on unmount
  useEffect(() => {
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/b1e4efb9-6dfb-45b4-ba47-7002b16a06b5', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sessionId: 'debug-session', runId: 'pre-fix', hypothesisId: 'H1', location: 'Receipt.tsx:useEffect:mount', message: 'Receipt mounted; registering receiptRef to store', data: { orderId: order?.order_id ?? null, hasRefObject: true, hasRefCurrent: !!receiptRef.current }, timestamp: Date.now() }) }).catch(() => { });
    // #endregion
    usePrinterStore.setState({ receiptRef });
    return () => {
      usePrinterStore.setState({ receiptRef: null });
    };
  }, []);

  // reset readiness on order change
  useEffect(() => {
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/b1e4efb9-6dfb-45b4-ba47-7002b16a06b5', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sessionId: 'debug-session', runId: 'pre-fix', hypothesisId: 'H2', location: 'Receipt.tsx:useEffect:orderChange', message: 'Order changed; setReceiptReady(false)', data: { orderId: order?.order_id ?? null }, timestamp: Date.now() }) }).catch(() => { });
    // #endregion
    // Ensure store keeps the ref for subsequent jobs (store may have been cleared elsewhere)
    usePrinterStore.setState({ receiptRef });
    setReceiptReady(false);
  }, [order?.order_id]);

  const handleLayout = () => {
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/b1e4efb9-6dfb-45b4-ba47-7002b16a06b5', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sessionId: 'debug-session', runId: 'pre-fix', hypothesisId: 'H2', location: 'Receipt.tsx:handleLayout', message: 'onLayout fired; scheduling setReceiptReady(true)', data: { orderId: order?.order_id ?? null }, timestamp: Date.now() }) }).catch(() => { });
    // #endregion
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
      {!!order && receiptTemplates.length > 0 && (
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
