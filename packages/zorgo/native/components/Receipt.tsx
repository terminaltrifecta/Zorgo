import React, { useEffect, useRef, useState } from "react";
import { InteractionManager, Text, View } from "react-native";
import ViewShot from "react-native-view-shot";
import { addMinutes, format, isValid } from "date-fns";

import { ChargeSchema, type ReceiptConfig } from "../../universal/schemas";
import type { OrderConfig } from "../../universal/schemas";
import { getOrderMethod } from "../../universal/utils/orderUtils";
import { getCurrentVersionItems, getOrderVersionCode } from "../../universal/utils/orderUtils";
import {
  aggergateCharges,
  calculateItemPrice,
  getSuccessfulCharges,
} from "../../universal/utils/priceUtils";
import {
  fontFamilyMap,
  formatPhone,
  formatPrice,
  receiptLineItemKey,
  sizeStyles,
  sortReceiptLineItems,
} from "../../universal/utils/receiptUtils";
import { Image } from "./Image";

import usePrinterStore, {
  setReceiptReady,
  type PrinterProfile,
} from "../store/PrinterStore";
import LogStore from "../../universal/store/LogStore";
import { buildPosSignal } from "../utils/posHealthChecks";
import { Charge } from "@shared";
import type { OrderItem } from "../../universal/interfaces";

interface ReceiptProps {
  order?: OrderConfig | null;
  config: ReceiptConfig;
  logo?: string;
  printerProfileOverride?: Partial<PrinterProfile> | null;
  previewWidthPx?: number;
  /** When true, do not register with PrinterStore (use for multi-preview or modals so capture ref stays on the POS hidden receipt). */
  previewOnly?: boolean;
}

export default function Receipt({
  order,
  config,
  logo,
  printerProfileOverride,
  previewWidthPx,
  previewOnly = false,
}: ReceiptProps) {
  const receiptRef = useRef<ViewShot>(null!);
  const lastRenderedOrderIdRef = useRef<number | null>(null);
  const [contentHeight, setContentHeight] = useState(0);

  // keep ref in store for printer capture and clear on unmount
  useEffect(() => {
    if (previewOnly) return;
    usePrinterStore.setState({ receiptRef });
    return () => {
      usePrinterStore.setState({ receiptRef: null });
    };
  }, [previewOnly]);

  // reset readiness on order change
  useEffect(() => {
    if (previewOnly) return;
    if (!order?.order_id) return;

    usePrinterStore.setState({ receiptRef });
    setReceiptReady(false);

    // wait for layout to settle then signal ready
    const timer = setTimeout(() => {
      requestAnimationFrame(() => {
        InteractionManager.runAfterInteractions(() => {
          setReceiptReady(true);
        });
      });
    }, 300);

    return () => clearTimeout(timer);
  }, [order?.order_id, previewOnly]);

  const handleLayout = (height: number) => {
    if (height !== contentHeight) {
      setContentHeight(height);
    }
    requestAnimationFrame(() => {
      InteractionManager.runAfterInteractions(() => {
        if (previewOnly) return;
        setReceiptReady(true);
        if (
          order?.order_id &&
          lastRenderedOrderIdRef.current !== order.order_id
        ) {
          lastRenderedOrderIdRef.current = order.order_id;
          void LogStore.getState().trackHealthSignal(
            buildPosSignal("order_render_ready", {
              details: {
                order_id: order.order_id,
              },
            }),
          );
        }
      });
    });
  };

  const receiptWidth = usePrinterStore((state) => {
    if (previewWidthPx) return previewWidthPx;
    if (printerProfileOverride?.previewWidthPx)
      return printerProfileOverride.previewWidthPx;
    const registerId = state.printerAssignments.register[0];
    if (!registerId) return 300;
    return state.printerProfiles[registerId]?.previewWidthPx || 300;
  });
  const receiptVerticalScale = usePrinterStore((state) => {
    if (printerProfileOverride?.verticalScale != null)
      return printerProfileOverride.verticalScale;
    const registerId = state.printerAssignments.register[0];
    if (!registerId) return 1;
    return state.printerProfiles[registerId]?.verticalScale || 1;
  });
  const scaledHeight =
    contentHeight > 0 ? contentHeight * receiptVerticalScale : undefined;
  const scaleOffsetY =
    contentHeight > 0 ? ((receiptVerticalScale - 1) * contentHeight) / 2 : 0;
  const { global, header, body, footer } = config;
  const sizes = sizeStyles[global.base_font_size];
  const fontFamily = fontFamilyMap[global.font_family];
  const alignment =
    global.text_alignment === "center" ? "text-center" : "text-left";

  if (!order) {
    return (
      <ViewShot
        ref={receiptRef}
        style={{ backgroundColor: "white", alignSelf: "flex-start" }}
        options={{
          format: "jpg",
          quality: 0.9,
          handleGLSurfaceViewOnAndroid: true,
        }}
      >
        <View
          collapsable={false}
          style={{ width: receiptWidth, height: scaledHeight }}
        >
          <View
            collapsable={false}
            onLayout={(event) => handleLayout(event.nativeEvent.layout.height)}
            style={{
              width: receiptWidth,
              transform: [
                { translateY: scaleOffsetY },
                { scaleY: receiptVerticalScale },
              ],
            }}
            className={["bg-white flex flex-col", sizes.container].join(" ")}
          >
            <Text className="text-black">No order selected</Text>
          </View>
        </View>
      </ViewShot>
    );
  }

  const source =
    getOrderMethod(order.method_id as number) ||
    `Method ${order.method_id ?? "-"}`;

  const dueAt = (() => {
    if (!order.time_requested) return addMinutes(order.time_placed, 20);
    const parsed = new Date(order.time_requested as any);
    return isValid(parsed) ? parsed : addMinutes(order.time_placed, 20);
  })();
  const versionCode = getOrderVersionCode(order as any);
  const receiptItemsRaw =
    versionCode > 1
      ? getCurrentVersionItems(order as any, { includeRemoved: true })
      : order.items;
  const receiptItems = sortReceiptLineItems(
    (receiptItemsRaw ?? []) as OrderItem[],
  );

  // Calculate totals from successful charges only (same rule as OrderSummary / payment).
  // Including pending/failed/void rows double-counts against what the UI shows as collected.
  const settledCharges = getSuccessfulCharges(order.charges as Charge[]);
  const fallbackSubtotal =
    order.subtotal ??
    order.items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const charge = settledCharges.length > 0
    ? aggergateCharges(settledCharges)
    : {
      id: -1,
      subtotal: fallbackSubtotal,
      tax: Math.floor(fallbackSubtotal * 0.06),
      total: fallbackSubtotal + Math.floor(fallbackSubtotal * 0.06),
      tip: 0,
      discount: 0,
      service_fee: 0,
      charge_status: 1,
    };

  const amountBeforeGratuity =
    charge.subtotal +
    charge.tax +
    (charge.service_fee ?? 0) -
    (charge.discount ?? 0);

  const serviceFeeCents = charge.service_fee ?? 0;
  const showServiceFeeRow =
    footer.show_tax_breakdown &&
    footer.show_service_fee &&
    serviceFeeCents > 0;
  const mergeTaxAndServiceFeeIntoTaxRow =
    footer.show_tax_breakdown &&
    footer.show_tax &&
    !footer.show_service_fee &&
    serviceFeeCents > 0;
  const taxRowLabel = mergeTaxAndServiceFeeIntoTaxRow
    ? "Tax and service fee"
    : "Tax";
  const taxRowCents = mergeTaxAndServiceFeeIntoTaxRow
    ? charge.tax + serviceFeeCents
    : charge.tax;

  return (
    <ViewShot
      ref={receiptRef}
      style={{ backgroundColor: "white", alignSelf: "flex-start" }}
      options={{
        format: "jpg",
        quality: 0.9,
        handleGLSurfaceViewOnAndroid: true,
      }}
    >
      <View
        collapsable={false}
        style={{ width: receiptWidth, height: scaledHeight }}
      >
        <View
          collapsable={false}
          onLayout={(event) => handleLayout(event.nativeEvent.layout.height)}
          style={{
            width: receiptWidth,
            transform: [
              { translateY: scaleOffsetY },
              { scaleY: receiptVerticalScale },
            ],
          }}
          className={[
            "bg-white flex flex-col",
            fontFamily,
            sizes.container,
          ].join(" ")}
        >
          {/* Header Section */}
          <View className="flex flex-col gap-1">
            {/* Order Number & Logo Row */}
            <View
              className={[
                "flex flex-row items-start justify-between",
                global.text_alignment === "center" && "justify-center",
              ].join(" ")}
            >
              {header.show_order_number && (
                <Text
                  className={[
                    sizes.orderNumber,
                    header.order_number_style === "bold"
                      ? "font-black"
                      : "font-normal",
                    "text-black",
                  ].join(" ")}
                >
                  {order.order_id}
                </Text>
              )}
              {versionCode > 1 && (
                <Text className={[sizes.headerText, "text-red-700 font-black"].join(" ")}>
                  MODIFIED v{versionCode}
                </Text>
              )}

              {header.show_logo &&
                !!logo &&
                global.text_alignment !== "center" && (
                  <Image
                    source={{ uri: logo }}
                    className="w-12 h-12"
                    resizeMode="contain"
                  />
                )}
            </View>

            {/* Customer Name */}
            {header.show_customer_name && (
              <View className={[sizes.headerText, alignment].join(" ")}>
                <Text className="font-medium text-black">
                  {order.customer.first_name} {order.customer.last_name}{" "}
                  <Text className="text-gray-500">- {source}</Text>
                </Text>
                {!!order.customer.phone && (
                  <Text className="text-gray-600">
                    {formatPhone(order.customer.phone)}
                  </Text>
                )}
              </View>
            )}

            {/* Times */}
            {header.show_time_info && (
              <View className={[sizes.headerText, alignment].join(" ")}>
                <Text className="text-gray-600">
                  Placed {format(order.time_placed, "MM/dd/yyyy h:mm a")}
                </Text>
                <Text className="text-gray-600">
                  Due {format(dueAt, "h:mm a")}
                </Text>
              </View>
            )}
          </View>

          <View className="border-t" />

          {/* Body Section - Items */}
          <View className="flex flex-col gap-3">
            {receiptItems.map((item, idx) => {
              const removals =
                item.components
                  ?.filter((comp: any) => comp.quantity_servings === 0)
                  .map((comp: any) => comp.name) || [];

              const price = calculateItemPrice(item as any);
              const isRemoved = item.change_type === "removed";
              const isAdded = item.change_type === "added";

              return (
                <React.Fragment key={receiptLineItemKey(item, idx)}>
                  <View className="flex flex-col gap-0.5">
                    {isAdded && (
                      <Text className="text-xs font-black text-green-700 uppercase tracking-wide">
                        Added
                      </Text>
                    )}
                    {isRemoved && (
                      <Text className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                        Removed
                      </Text>
                    )}
                    {/* Item name with quantity */}
                    <View
                      className={[
                        "flex flex-row",
                        global.text_alignment === "center"
                          ? "justify-center gap-4"
                          : "justify-between",
                      ].join(" ")}
                    >
                      <View className="flex flex-row gap-2 items-baseline font-bold">
                        <Text
                          className={[
                            sizes.itemQuantity,
                            isRemoved ? "text-gray-400 line-through" : "text-black",
                            isAdded ? "font-black" : "",
                          ].join(" ")}
                        >
                          {item.quantity} x
                        </Text>
                        <Text
                          className={[
                            sizes.itemName,
                            isRemoved ? "text-gray-400 line-through" : "text-black",
                            isAdded ? "font-black" : "",
                          ].join(" ")}
                        >
                          {item.name}
                        </Text>
                      </View>
                      {body.show_prices && (
                        <Text
                          className={[
                            sizes.price,
                            isRemoved ? "text-gray-400 line-through" : "text-black",
                            isAdded ? "font-black" : "",
                          ].join(" ")}
                        >
                          {formatPrice(price)}
                        </Text>
                      )}
                    </View>

                    {/* Selections/Modifiers grouped by rule */}
                    {body.show_modifiers &&
                      item.selections?.map(
                        (ruleSelection: any, rsIdx: number) => {
                          const activeSelections = (
                            ruleSelection.selections || []
                          ).filter((s: any) => (s.quantity ?? 0) > 0);
                          if (activeSelections.length === 0) return null;

                          return (
                            <View key={rsIdx} className="ml-6">
                              <Text
                                className={[
                                  sizes.modifier,
                                  "text-gray-600",
                                ].join(" ")}
                              >
                                <Text className="font-medium">
                                  {ruleSelection.group_name}:
                                </Text>{" "}
                                {body.compact_view
                                  ? activeSelections
                                    .map((s: any) =>
                                      s.quantity > 1
                                        ? `${s.quantity}x ${s.name}`
                                        : s.name,
                                    )
                                    .join(", ")
                                  : ""}
                              </Text>

                              {!body.compact_view &&
                                activeSelections.map((s: any) => (
                                  <Text
                                    key={s.id}
                                    className={[
                                      sizes.modifier,
                                      "text-gray-600 ml-2",
                                    ].join(" ")}
                                  >
                                    {s.quantity > 1
                                      ? `• ${s.quantity}x ${s.name}`
                                      : `• ${s.name}`}
                                  </Text>
                                ))}
                            </View>
                          );
                        },
                      )}

                    {/* Removals */}
                    {body.show_modifiers && removals.length > 0 && (
                      <View className="ml-6">
                        <Text
                          className={[sizes.modifier, "text-gray-600"].join(
                            " ",
                          )}
                        >
                          <Text className="font-medium">Remove:</Text>{" "}
                          <Text className="font-bold">
                            {removals.join(", ")}
                          </Text>
                        </Text>
                      </View>
                    )}

                    {/* Item Notes/Comments */}
                    {body.show_item_notes && !!item.comments && (
                      <View className="ml-6">
                        <Text
                          className={[
                            sizes.notes,
                            "text-black font-medium",
                          ].join(" ")}
                        >
                          <Text className="font-medium not-italic">
                            Comments:
                          </Text>{" "}
                          <Text className="font-bold">{item.comments}</Text>
                        </Text>
                      </View>
                    )}
                  </View>
                  <View className="border-t" />
                </React.Fragment>
              );
            })}
          </View>

          {/* Footer Section - Totals */}
          <View className="flex flex-col gap-1">
            {footer.show_tax_breakdown && footer.show_subtotal && (
              <View
                className={[
                  "flex flex-row justify-between",
                  sizes.price,
                ].join(" ")}
              >
                <Text>Subtotal</Text>
                <Text>{formatPrice(charge.subtotal)}</Text>
              </View>
            )}
            {footer.show_tax_breakdown && footer.show_tax && (
              <View
                className={[
                  "flex flex-row justify-between",
                  sizes.price,
                  "text-gray-600",
                ].join(" ")}
              >
                <Text>{taxRowLabel}</Text>
                <Text>{formatPrice(taxRowCents)}</Text>
              </View>
            )}
            {showServiceFeeRow && (
              <View
                className={[
                  "flex flex-row justify-between",
                  sizes.price,
                  "text-gray-600",
                ].join(" ")}
              >
                <Text>Service fee</Text>
                <Text>{formatPrice(serviceFeeCents)}</Text>
              </View>
            )}
            {footer.show_tax_breakdown &&
              footer.show_tip &&
              !footer.show_suggested_tips &&
              !footer.show_customer_signature &&
              (charge.tip ?? 0) > 0 && (
                <View
                  className={[
                    "flex flex-row justify-between",
                    sizes.price,
                    "text-gray-600",
                  ].join(" ")}
                >
                  <Text>Tip</Text>
                  <Text>{formatPrice(charge.tip ?? 0)}</Text>
                </View>
              )}
            {footer.show_suggested_tips &&
              !footer.show_customer_signature &&
              (footer.suggested_tip_percentages?.length ?? 0) > 0 && (
                <View className=" flex flex-col gap-1 border border-gray-400 p-2">
                  {footer.suggested_tip_percentages!.map((pct, i) => (
                    <View
                      key={`sug-${i}-${pct}`}
                      className={[
                        "flex flex-row justify-between",
                        sizes.price,
                        "text-gray-600",
                      ].join(" ")}
                    >
                      <Text>
                        Suggested tip ({Math.round(pct * 100)}%)
                      </Text>
                      <Text>
                        {formatPrice(Math.round(charge.subtotal * pct))}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

            {footer.show_grand_total && !footer.show_customer_signature && (
              <View
                className={[
                  "flex flex-row items-baseline gap-2",
                  sizes.total,
                  global.text_alignment === "center"
                    ? "justify-center"
                    : "justify-end",
                ].join(" ")}
              >
                <Text>{footer.total_line_label}</Text>
                <Text>{formatPrice(charge.total)}</Text>
              </View>
            )}

            {footer.show_customer_signature && (
              <View className="mt-2 flex flex-col gap-2 border border-gray-800 p-2">
                <Text
                  className={[sizes.price, "font-black text-black"].join(" ")}
                >
                  {"Tip & total"}
                </Text>
                {footer.show_suggested_tips &&
                  (footer.suggested_tip_percentages?.length ?? 0) > 0 && (
                    <View className="flex flex-col gap-1.5">
                      {footer.suggested_tip_percentages!.map((pct, i) => {
                        const tipAmt = Math.round(charge.subtotal * pct);
                        const totalWithTip = amountBeforeGratuity + tipAmt;
                        return (
                          <View
                            key={`sig-sug-${i}-${pct}`}
                            className="flex flex-row items-start gap-2"
                          >
                            <Text
                              className={[sizes.price, "text-black"].join(" ")}
                            >
                              ☐
                            </Text>
                            <View className="min-w-0 flex-1 flex flex-col gap-0.5">
                              <View className="flex flex-row flex-wrap justify-between gap-x-2">
                                <Text
                                  className={[
                                    sizes.price,
                                    "shrink text-black",
                                  ].join(" ")}
                                >
                                  {`${Math.round(pct * 100)}% tip (${formatPrice(tipAmt)})`}
                                </Text>
                                <Text
                                  className={[
                                    sizes.price,
                                    "font-semibold text-black",
                                  ].join(" ")}
                                >
                                  Total {formatPrice(totalWithTip)}
                                </Text>
                              </View>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  )}
                <View className="mt-1 flex flex-col gap-2">
                  <View className="flex flex-row items-end gap-2">
                    <Text
                      className={[sizes.price, "shrink-0 text-black"].join(" ")}
                    >
                      Custom tip: $
                    </Text>
                    <View className="min-h-[14px] min-w-0 flex-1 border-b border-black" />
                  </View>
                  <View className="flex flex-row items-end gap-2">
                    <Text
                      className={[sizes.price, "shrink-0 text-black"].join(" ")}
                    >
                      {"Grand total: $"}
                    </Text>
                    <View className="min-h-[14px] min-w-0 flex-1 border-b border-black" />
                  </View>
                </View>
                <View className="mt-2 flex flex-col gap-2  border-gray-400 pt-2">
                  <Text
                    className={[sizes.footer, "text-black leading-snug"].join(
                      " ",
                    )}
                  >
                    {footer.customer_signature_agreement}
                  </Text>
                  <View className="flex flex-row items-end gap-2 mt-8">
                    <Text
                      className={[sizes.price, "shrink-0 text-black"].join(" ")}
                    >
                      Signature:
                    </Text>
                    <View className="min-h-[18px] min-w-0 flex-1 border-b border-black" />
                  </View>
                </View>
              </View>
            )}

            {!!footer.custom_message && (
              <Text
                className={["mt-2 text-gray-600", sizes.footer, alignment].join(
                  " ",
                )}
              >
                {footer.custom_message}
              </Text>
            )}
          </View>
        </View>
      </View>
    </ViewShot>
  );
}
