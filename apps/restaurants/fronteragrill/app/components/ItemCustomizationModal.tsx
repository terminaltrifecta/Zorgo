"use client";

import React, { useState, useEffect } from "react";
import { CheckCircle } from "react-bootstrap-icons";
import Modal from "./Modal";
import NumberInput from "./numberInput/numberInput";
import { useItemCustomization } from "@zorgo-website-core";
import type {
  MenuItem,
  OrderItem,
  Rule,
  RuleComponent,
  RuleItem,
} from "@zorgo-website-core";

interface Popup {
  id: number;
  message: string;
}

interface ItemCustomizationModalProps {
  item: MenuItem | null;
  isOpen: boolean;
  onClose: () => void;
  onAddToCart: (orderItem: OrderItem) => void;
}

export default function ItemCustomizationModal({
  item,
  isOpen,
  onClose,
  onAddToCart,
}: ItemCustomizationModalProps) {
  const [popups, setPopups] = useState<Popup[]>([]);

  const {
    workingItem,
    setWorkingItem,
    handleRuleSelection,
    handleComponentSelection,
    areAllRulesValid,
    getRuleValidationMessage,
    handleSubmit: hookHandleSubmit,
    currentPrice,
  } = useItemCustomization({
    variant: isOpen ? (item?.variants[0] || null) : null,
    menuItem: item,
    onSubmit: onAddToCart,
    menuItem: isOpen ? item : undefined,
  });

  // Function to trigger haptic feedback
  const triggerHapticFeedback = () => {
    if ("vibrate" in navigator) {
      navigator.vibrate(100);
    }
  };

  const handleAddToCart = () => {
    const result = hookHandleSubmit();
    if (result) {
      onClose();
      const newPopup: Popup = {
        id: Date.now(),
        message: `${result.name} added to cart!`,
      };
      setPopups((prevPopups) => [...prevPopups, newPopup]);
      triggerHapticFeedback();
      setTimeout(() => {
        setPopups((prevPopups) =>
          prevPopups.filter((popup) => popup.id !== newPopup.id)
        );
      }, 3000);
    }
  };

  // Disable background scrolling when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "auto";
    }
    return () => {
      document.body.style.overflow = "auto";
    };
  }, [isOpen]);

  if (!item || !workingItem) return null;

  return (
    <>
      <Modal open={isOpen} onClose={onClose}>
        <div className="text-center flex flex-col items-center w-56 lg:w-96">
          <div className="my-4 space-y-2">
            <div className="">
              <div className="text-lg font-black text-gray-800">
                {workingItem.name}
              </div>
              <div className="text-sm text-gray-500">
                ${(currentPrice / 100).toFixed(2)}
              </div>
            </div>

            <div className="space-y-4 max-h-64 overflow-y-auto">
              {item.rules?.map((rule: Rule) => {
                const ruleSelection = workingItem?.selections?.find(
                  (s) => s.rule_id === rule.rule_id
                );
                const selectedCount =
                  ruleSelection?.selections.reduce(
                    (acc, sel) => acc + sel.quantity,
                    0
                  ) || 0;

                return (
                  <div key={rule.rule_id} className="space-y-2">
                    {/* Rule Group Header */}
                    <div className="text-sm font-semibold text-gray-700 border-b border-gray-200 pb-1">
                      {rule.group_name}
                      <span className="text-xs text-gray-500 ml-2">
                        {rule.max_selection === 1
                          ? `(Choose 1)`
                          : `(${selectedCount}/${rule.max_selection})`}
                      </span>
                    </div>

                    {/* Validation Message */}
                    {getRuleValidationMessage(rule) && (
                      <div className="text-xs text-red-500">
                        {getRuleValidationMessage(rule)}
                      </div>
                    )}

                    {/* Components for this rule */}
                    <div className="space-y-1">
                      {!rule.components || rule.components.length === 0 ? (
                        <div className="text-xs text-gray-500"></div>
                      ) : (
                        rule.components.map((component: RuleComponent) => {
                          const isSelected = ruleSelection?.selections.some(
                            (sel) =>
                              sel.id === component.component_id &&
                              sel.type === "component"
                          );

                          return (
                            <div
                              key={component.component_id}
                              className="flex space-x-2 cursor-pointer"
                              onClick={() => {
                                handleRuleSelection(
                                  rule.rule_id!,
                                  component,
                                  undefined
                                );
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={isSelected || false}
                                readOnly
                              />
                              <div className="text-gray-500">
                                {component.name}
                              </div>
                              <div>
                                ${(component.upcharge_price / 100).toFixed(2)}
                              </div>
                            </div>
                          );
                        })
                      )}

                      {!rule.items || rule.items.length === 0 ? (
                        <div className="text-xs text-gray-500"></div>
                      ) : (
                        rule.items.map((ruleItem: RuleItem) => {
                          const isSelected = ruleSelection?.selections.some(
                            (sel) =>
                              sel.id === ruleItem.item_id && sel.type === "item"
                          );

                          return (
                            <div
                              key={ruleItem.item_id}
                              className="flex space-x-2 cursor-pointer"
                              onClick={() => {
                                handleRuleSelection(
                                  rule.rule_id!,
                                  undefined,
                                  ruleItem
                                );
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={isSelected || false}
                                readOnly
                              />
                              <div className="text-gray-500">
                                {ruleItem.name}
                              </div>
                              <div>
                                ${(ruleItem.upcharge_price / 100).toFixed(2)}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Default components (tap to toggle) */}
              <div className="space-y-2">
                <div className="text-sm font-semibold text-gray-700 border-b border-gray-200 pb-1">
                  Default Components
                </div>

                <div className="space-y-1">
                  {(workingItem?.components || []).map(
                    (component, index: number) => {
                      const defaultQuantity = component.servings_per_item ?? 1;
                      const currentQuantity =
                        component.quantity_servings ?? defaultQuantity;
                      const isSelected = currentQuantity > 0;
                      const displayPrice =
                        component.upcharge ?? component.price_per_serving ?? 0;

                      return (
                        <div
                          key={component.id}
                          className="flex space-x-2 cursor-pointer"
                          onClick={() =>
                            handleComponentSelection(
                              index,
                              isSelected ? 0 : defaultQuantity
                            )
                          }
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            readOnly
                          />
                          <div className="text-gray-500">{component.name}</div>
                          <div>${(displayPrice / 100).toFixed(2)}</div>
                        </div>
                      );
                    }
                  )}
                </div>
              </div>
            </div>

            <NumberInput
              value={workingItem?.quantity || 1}
              increase={() => {
                if (workingItem) {
                  setWorkingItem({
                    ...workingItem,
                    quantity: workingItem.quantity + 1,
                  });
                }
              }}
              decrease={() => {
                if (workingItem && workingItem.quantity > 1) {
                  setWorkingItem({
                    ...workingItem,
                    quantity: workingItem.quantity - 1,
                  });
                }
              }}
            />
            <input
              placeholder={"Custom Instructions"}
              value={workingItem?.comments || ""}
              className="input p-2 border-2 rounded-md w-full"
              type="text"
              onChange={(event: any) => {
                if (workingItem) {
                  setWorkingItem({
                    ...workingItem,
                    comments: event.target.value,
                  });
                }
              }}
            />
          </div>
          <div className="flex gap-4 w-full">
            <div
              className={`btn w-full ${areAllRulesValid() ? "btn-danger" : "btn-secondary"}`}
              onClick={() => {
                if (areAllRulesValid()) {
                  handleAddToCart();
                }
              }}
            >
              <div className="uppercase">
                {areAllRulesValid() ? "Add" : "Complete Selection"}
              </div>
            </div>

            <div className="btn btn-light w-full" onClick={() => onClose()}>
              <div className="uppercase">Cancel</div>
            </div>
          </div>
        </div>
      </Modal>

      {/* Centered Stackable Popups at the Bottom */}
      <div
        className="position-fixed bottom-0 start-50 translate-middle-x p-3"
        style={{ zIndex: 1051, maxWidth: "300px", width: "100%" }}
      >
        {popups.map((popup) => (
          <div
            key={popup.id}
            className="toast show mb-2"
            style={{
              backgroundColor: "#140a02",
              color: "#fff6eb",
              animation: "fade-in-out 3s",
              borderRadius: "8px",
            }}
          >
            <div className="toast-body d-flex align-items-center">
              <CheckCircle className="me-2" size={24} />
              {popup.message}
              <div
                className="progress ms-2"
                style={{ height: "4px", flexGrow: 1 }}
              >
                <div
                  className="progress-bar"
                  style={{ width: "100%", animation: "progress 3s linear" }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      <style jsx>{`
        @keyframes fade-in-out {
          0% {
            opacity: 0;
          }
          10% {
            opacity: 1;
          }
          90% {
            opacity: 1;
          }
          100% {
            opacity: 0;
          }
        }
        @keyframes progress {
          from {
            width: 100%;
          }
          to {
            width: 0;
          }
        }
      `}</style>
    </>
  );
}
