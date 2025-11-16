"use client";

import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { addToCart } from "@/slices/cartSlice";
import React, { use, useEffect } from "react";
import { Accordion, ListGroup } from "react-bootstrap";
import { useState } from "react";
import { CartPlusFill, CheckCircle, Icon2Square } from "react-bootstrap-icons"; // Importing Bootstrap icon
import { CartAlt, PlusCircle } from "iconoir-react";
import "../Accordion Menu/AccordionMenu.css";
import { supabase } from "@/app/supabase";
import {
  CategoryData,
  MenuItemData,
  ComponentSelection,
  OrderedItemData,
  Rule,
  RuleComponent,
  RuleItem,
} from "@/app/interfaces";
import Modal from "../Modal";
import NumberInput from "../numberInput/numberInput";
import { RootState } from "@/lib/store";
import Button from "../Button";
import { CartPlus } from "iconoir-react/regular";

interface Popup {
  id: number;
  message: string;
}

// Interface for tracking selections per rule
interface RuleSelection {
  ruleId: number;
  groupName: string;
  minSelection: number;
  maxSelection: number;
  selectedComponents: ComponentSelection[];
}

export default function AccordionMenuOrder() {
  // Redux state and dispatch
  const dispatch = useAppDispatch();
  const menu = useAppSelector((state: RootState) => state.menu);
  const popularItems = useAppSelector((state) => state.menu.popularItems);

  //current item state for modal
  const [selectedItem, setSelectedItem] = useState<MenuItemData | null>(null);
  const [price, setPrice] = useState(0);
  const [ruleSelections, setRuleSelections] = useState<RuleSelection[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [instructions, setInstructions] = useState("");

  const [open, setOpen] = useState(false);
  const [popups, setPopups] = useState<Popup[]>([]);

  // Function to trigger haptic feedback
  const triggerHapticFeedback = () => {
    if ("vibrate" in navigator) {
      navigator.vibrate(100); // Vibrate for 100ms
    }
  };

  function openModifications(item: MenuItemData) {
    setSelectedItem(item);
    setPrice(item.price); // Keep in cents for consistency
    setQuantity(1);
    setInstructions("");

    // Initialize rule selections for this item
    const initialRuleSelections: RuleSelection[] = (item.rules || []).map(rule => ({
      ruleId: rule.rule_id,
      groupName: rule.group_name,
      minSelection: rule.min_selection,
      maxSelection: rule.max_selection,
      selectedComponents: []
    }));

    setRuleSelections(initialRuleSelections);
    setOpen(true);
  }

  function handleAddToCart(item: MenuItemData) {
    // Flatten all selected components from all rules
    const allSelectedComponents = ruleSelections.flatMap(rule => rule.selectedComponents);

    // Transform rule selections to backend format
    const selections = ruleSelections
      .filter(rule => rule.selectedComponents.length > 0) // Only include rules with selections
      .map(rule => {
        const ruleObj = item.rules?.find(r => r.rule_id === rule.ruleId);
        return {
          rule: ruleObj!,
          selections: rule.selectedComponents.map(comp => ({
            type: "component" as const,
            name: comp.component_name,
            id: comp.component_id,
            quantity: comp.quantity,
            upcharge: comp.upcharge_price || 0
          }))
        };
      });

    // Converts from MenuItemData to OrderedItemData
    const orderedItem: OrderedItemData = {
      item_name: item.name,
      item_id: item.item_id,
      price: price, // Base price in cents
      quantity: quantity,
      comments: instructions,
      components: allSelectedComponents,
      selections: selections.length > 0 ? selections : undefined, // Only include if there are selections
    };

    dispatch(addToCart(orderedItem));
    setOpen(false);

    const newPopup: Popup = {
      id: Date.now(),
      message: `${item.name} added to cart!`,
    };

    setPopups((prevPopups) => [...prevPopups, newPopup]);

    // Trigger haptic feedback
    triggerHapticFeedback();

    setTimeout(() => {
      setPopups((prevPopups) =>
        prevPopups.filter((popup) => popup.id !== newPopup.id)
      );
    }, 3000);
  }

  const handleSelectionChange = (ruleId: number, selection: RuleComponent | RuleItem, type: 'component' | 'item') => {
    setRuleSelections(prevSelections => {
      const ruleIndex = prevSelections.findIndex(rule => rule.ruleId === ruleId);
      if (ruleIndex === -1) return prevSelections;

      const rule = prevSelections[ruleIndex];

      // For items, we need to convert to ComponentSelection format
      const selectionId = type === 'component' ? (selection as RuleComponent).component_id : (selection as RuleItem).item_id;
      const selectionName = type === 'component' ? (selection as RuleComponent).component_name : (selection as RuleItem).name;
      const upchargePrice = selection.upcharge_price;

      const existingComponent = rule!.selectedComponents.find(
        (comp) => comp.component_id === selectionId
      );

      let newSelectedComponents: ComponentSelection[];

      if (existingComponent) {
        // Remove selection
        newSelectedComponents = rule!.selectedComponents.filter(
          (comp) => comp.component_id !== selectionId
        );
      } else {
        // Check if adding would exceed max selection
        if (rule!.selectedComponents.length >= rule!.maxSelection) {
          // If max is 1, replace the current selection
          if (rule!.maxSelection === 1) {
            newSelectedComponents = [
              {
                component_id: selectionId,
                component_name: selectionName,
                quantity: 1,
                price: 0,
                upcharge_price: upchargePrice,
              },
            ];
          } else {
            // Don't add if max reached and max > 1
            return prevSelections;
          }
        } else {
          // Add selection normally
          newSelectedComponents = [
            ...rule!.selectedComponents,
            {
              component_id: selectionId,
              component_name: selectionName,
              quantity: 1,
              price: 0,
              upcharge_price: upchargePrice,
            },
          ];
        }
      }

      // Update the rule selection
      const newSelections = [...prevSelections];
      newSelections[ruleIndex] = {
        ...rule!,
        selectedComponents: newSelectedComponents,
      };

      return newSelections;
    });
  };

  // Check if all rules are valid (meet min selection requirements)
  const areAllRulesValid = () => {
    return ruleSelections.every(
      (rule) => rule.selectedComponents.length >= rule.minSelection
    );
  };

  // Get validation message for a rule
  const getRuleValidationMessage = (rule: RuleSelection) => {
    if (rule.selectedComponents.length < rule.minSelection) {
      return `Please select at least ${rule.minSelection} option${rule.minSelection > 1 ? 's' : ''}`;
    }
    if (rule.selectedComponents.length > rule.maxSelection) {
      return `Please select no more than ${rule.maxSelection} option${rule.maxSelection > 1 ? 's' : ''}`;
    }
    return null;
  };

  return (
    <div className="gap-y-4 grid">
      <div className="w-full grid md:grid-cols-3 gap-2">
        {popularItems.map((item: MenuItemData, index: number) => {
          return (
            <div
              key={index}
              className="p-3 grid grid-cols-4 justify-between rounded-xl bg-amigoswhite"
            >
              <div className="col-span-3">
                <div className="text-xl text-amigosred font-bold">
                  #{index + 1} most ordered item!
                </div>
                <div className="flex gap-4">
                  <div className="text-xl font-bold">{item.name}</div>
                  <div className="text-xl">
                    ${(item.price / 100).toFixed(2)}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-center">
                <PlusCircle
                  onClick={() => openModifications(item)}
                  className="transition hover:rotate-12 hover:text-amigosred"
                  width={36}
                  height={36}
                  strokeWidth={2}
                />
              </div>
            </div>
          );
        })}
      </div>

      <Accordion>
        {menu.categories.map((category: CategoryData, index) => (
          <Accordion.Item eventKey={`${index + 1}`} key={category.category_id}>
            <Accordion.Header>
              <div className="text-xl font-bold">
                {category.name}
              </div>
            </Accordion.Header>
            <Accordion.Body>
              <ListGroup variant="flush">
                {menu.menuItems
                  .filter(
                    (item: MenuItemData) =>
                      item.category_id === category.category_id
                  )
                  .map((item: MenuItemData) => (
                    <ListGroup.Item
                      key={item.item_id}
                      className="d-flex justify-content-between align-items-center"
                    >
                      <span>
                        {item.name + " - $" + (item.price / 100).toFixed(2)}
                      </span>
                      <div
                        className="icon"
                        onClick={() => openModifications(item)}
                      >
                        <PlusCircle width={24} height={24} strokeWidth={2} />
                      </div>
                    </ListGroup.Item>
                  ))}
              </ListGroup>
            </Accordion.Body>
          </Accordion.Item>
        ))}
      </Accordion>

      <Modal open={open} onClose={() => setOpen(false)}>
        <div className="text-center flex flex-col items-center w-56 lg:w-96">
          <div className="my-4 space-y-2">
            <div className="">
              <div className="text-lg font-black text-gray-800">
                {selectedItem?.name}
              </div>
              <div className="text-sm text-gray-500">
                {"$" + (((price + ruleSelections.flatMap(r => r.selectedComponents).reduce((sum, c) => sum + (c.upcharge_price || 0), 0)) * quantity) / 100).toFixed(2)}
              </div>
            </div>

            <div className="space-y-4 max-h-64 overflow-y-auto">
              {ruleSelections.map((ruleSelection) => (
                <div key={ruleSelection.ruleId} className="space-y-2">
                  {/* Rule Group Header */}
                  <div className="text-sm font-semibold text-gray-700 border-b border-gray-200 pb-1">
                    {ruleSelection.groupName}
                    <span className="text-xs text-gray-500 ml-2">
                      {ruleSelection.maxSelection === 1
                        ? `(Choose 1)`
                        : `(${ruleSelection.selectedComponents.length}/${ruleSelection.maxSelection})`}
                    </span>
                  </div>
                  
                  {/* Validation Message */}
                  {getRuleValidationMessage(ruleSelection) && (
                    <div className="text-xs text-red-500">
                      {getRuleValidationMessage(ruleSelection)}
                    </div>
                  )}

                  {/* Components and Items for this rule */}
                  <div className="space-y-1">
                    {(() => {
                      const rule = selectedItem?.rules?.find(
                        (r) => r.rule_id === ruleSelection.ruleId
                      );

                      if (!rule) {
                        return (
                          <div className="text-xs text-gray-500">
                            No options available for this rule
                          </div>
                        );
                      }

                      const hasComponents = rule.components && rule.components.length > 0;
                      const hasItems = rule.items && rule.items.length > 0;

                      if (!hasComponents && !hasItems) {
                        return <div className="text-xs text-gray-500">No options available for this rule</div>;
                      }

                      return (
                        <>
                          {/* Render components */}
                          {hasComponents && rule.components.map((component: RuleComponent) => (
                            <div
                              key={`component-${component.component_id}`}
                              className="flex space-x-2 cursor-pointer"
                              onClick={() => handleSelectionChange(ruleSelection.ruleId, component, 'component')}
                            >
                              <input
                                type="checkbox"
                                checked={ruleSelection.selectedComponents.some(
                                  (comp) => comp.component_id === component.component_id
                                )}
                                readOnly
                              />
                              <div className="text-gray-500">
                                {component.component_name}
                              </div>
                              <div>${(component.upcharge_price / 100).toFixed(2)}</div>
                            </div>
                          ))}

                          {/* Render items */}
                          {hasItems && rule.items.map((item: RuleItem) => (
                            <div
                              key={`item-${item.item_id}`}
                              className="flex space-x-2 cursor-pointer"
                              onClick={() => handleSelectionChange(ruleSelection.ruleId, item, 'item')}
                            >
                              <input
                                type="checkbox"
                                checked={ruleSelection.selectedComponents.some(
                                  (comp) => comp.component_id === item.item_id
                                )}
                                readOnly
                              />
                              <div className="text-gray-500">
                                {item.name}
                              </div>
                              <div>${(item.upcharge_price / 100).toFixed(2)}</div>
                            </div>
                          ))}
                        </>
                      );
                    })()}
                  </div>
                </div>
              ))}
            </div>

            <NumberInput
              value={quantity}
              increase={() => {
                setQuantity(quantity + 1);
              }}
              decrease={() => {
                if (quantity > 1) {
                  setQuantity(quantity - 1);
                }
              }}
            />
            <input
              placeholder={"Custom Instructions"}
              value={instructions}
              className="input p-2 border-2 rounded-md w-full"
              type="text"
              onChange={(event: any) => {
                setInstructions(event.target.value);
              }}
            />
          </div>
          <div className="flex gap-4 w-full">
            <div
              className={`btn w-full ${areAllRulesValid() ? 'btn-danger' : 'btn-secondary'}`}
              onClick={() => {
                if (areAllRulesValid()) {
                  handleAddToCart(selectedItem as MenuItemData);
                }
              }}
            >
              <div className="uppercase">
                {areAllRulesValid() ? 'Add' : 'Complete Selection'}
              </div>
            </div>

            <div
              className="btn btn-light w-full"
              onClick={() => setOpen(false)}
            >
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
    </div>
  );
}
