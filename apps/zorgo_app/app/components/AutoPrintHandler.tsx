import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import ViewShot from 'react-native-view-shot';
import { useAppDispatch, useAppSelector } from '../redux/store';
import { printImageThunk } from '../redux/slices/printSlice';
import { OrderReceipt } from '../utils/ReceiptGen';
import { Order } from '@zorgo/shared';
import { InteractionManager } from 'react-native';

interface AutoPrintHandlerProps {
  // This component handles auto-printing queue
}

export const AutoPrintHandler: React.FC<AutoPrintHandlerProps> = () => {
  const dispatch = useAppDispatch();
  const [autoPrintQueue, setAutoPrintQueue] = useState<Order[]>([]);
  const [currentlyPrinting, setCurrentlyPrinting] = useState<Order | null>(null);
  const receiptRef = useRef<ViewShot>(null);
  const selectedPrinter = useAppSelector(state => state.print.selectedPrinter);

  // Function to add orders to print queue (will be called from middleware)
  useEffect(() => {
    // Make this component available globally for the middleware to call
    (window as any).addToPrintQueue = (order: Order) => {
      if (selectedPrinter) {
        console.log(`Adding order ${order.order_id} to auto-print queue`);
        setAutoPrintQueue(prev => [...prev, order]);
      } else {
        console.log(`Auto-print skipped for order ${order.order_id}: No printer selected`);
      }
    };

    return () => {
      (window as any).addToPrintQueue = null;
    };
  }, [selectedPrinter]);

  // Process the print queue
  useEffect(() => {
    if (autoPrintQueue.length > 0 && !currentlyPrinting) {
      const nextOrder = autoPrintQueue[0];
      setCurrentlyPrinting(nextOrder);
      setAutoPrintQueue(prev => prev.slice(1));
    }
  }, [autoPrintQueue, currentlyPrinting]);

  // Handle actual printing when currentlyPrinting changes
  useEffect(() => {
    if (!currentlyPrinting) return;

    console.log(`Starting auto-print for order ${currentlyPrinting.order_id}`);

    // Give the component time to render
    const timer = setTimeout(() => {
      InteractionManager.runAfterInteractions(async () => {
        try {
          if (receiptRef.current?.capture) {
            console.log(`Capturing receipt for order ${currentlyPrinting.order_id}`);
            const uri = await receiptRef.current.capture();

            if (uri) {
              console.log(`Receipt captured successfully for order ${currentlyPrinting.order_id}, sending to printer`);
              await dispatch(printImageThunk(uri)).unwrap();
              console.log(`Auto-print completed for order ${currentlyPrinting.order_id}`);
            } else {
              console.error(`Failed to capture receipt for order ${currentlyPrinting.order_id}: Empty URI`);
            }
          } else {
            console.error(`ViewShot ref not available for order ${currentlyPrinting.order_id}`);
          }
        } catch (error) {
          console.error(`Error auto-printing order ${currentlyPrinting.order_id}:`, error);
        } finally {
          // Move to next order
          setCurrentlyPrinting(null);
        }
      });
    }, 1000); // 1 second delay to ensure proper rendering

    return () => clearTimeout(timer);
  }, [currentlyPrinting, dispatch]);

  return (
    <View style={{ 
      position: 'absolute', 
      top: -5000, 
      left: -5000, 
      opacity: 0, 
      pointerEvents: 'none' 
    }}>
      {currentlyPrinting && (
        <ViewShot 
          ref={receiptRef} 
          options={{ format: "png", quality: 1.0 }}
        >
          <View style={{ backgroundColor: "white" }}>
            <OrderReceipt order={currentlyPrinting} />
          </View>
        </ViewShot>
      )}
    </View>
  );
}; 