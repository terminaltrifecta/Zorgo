import React from "react";
import NumberInput from "../numberInput/numberInput";
import { Xmark } from "iconoir-react";
import {
  calculateItemPrice,
  type MenuItem,
  type OrderComponent,
  type OrderItem,
  type Rule,
  type RuleSelection,
  type Selection,
  useMenu,
  useCart,
} from "@zorgo-website-core";

// The CartItem functional component takes CartItemProps as props
export default function CartItem({
  item,
  index,
}: {
  item: OrderItem;
  index: number;
}) {
  const total = calculateItemPrice(item);
  const { updateItem, removeItem } = useCart();
  const menu = useMenu().items;
  const menuItem = menu.find((m: MenuItem) =>
    m.variants.some((v) => v.item_id === item.item_id)
  );

  return (
    <div className="whiteBackground whiteBorder space-y-2 px-4 py-2 my-4">
      <div className="flex justify-between items-center">
        <div className="flex flex-col">
          <div className="cardTitle">{item.name}</div>{" "}
          {/* Display the name of the item as the card title */}
          <div className="cardTitle fw-light"> ${(total / 100).toFixed(2)}</div>
        </div>
        <div className="d-flex">
          <NumberInput
            value={item.quantity}
            increase={() => {
              updateItem({ ...item, quantity: item.quantity + 1 }, index);
            }}
            decrease={() => {
              updateItem({ ...item, quantity: item.quantity - 1 }, index);
            }}
          />
          {/* Display the price, formatted to two decimal places */}
          <div
            className="clickable ps-2"
            onClick={() => {
              removeItem(index);
            }}
          >
            <Xmark className="icon" width={24} height={24} strokeWidth={2.2} />
          </div>
        </div>
      </div>

      {/* show removed components + rule selections */}
      <div className="flex flex-col gap-2">
        {/* render rule sleections */}
        {/* should group by rule_id and render group_name of corresponding rule */}
        {item.selections?.map((selection: RuleSelection) => (
          <div className="" key={selection.rule_id}>
            <div className="text-gray-500 font-semibold">
              {
                menuItem?.rules.find(
                  (rule: Rule) => rule.rule_id === selection.rule_id
                )?.group_name
              }
            </div>
            <div className="text-gray-500">
              {selection.selections.map((selection: Selection) => (
                <div key={selection.id} className="flex gap-2">
                  <div className="text-gray-500">{selection.name}</div>
                  <div className="text-gray-500 font-light">
                    {selection.upcharge &&
                      selection.upcharge > 0 &&
                      "+$" + (selection.upcharge! / 100).toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-col">
        {/* render removals */}

        {item.components &&
          item.components.filter(
            (component: OrderComponent) => component.quantity_servings == 0
          ).length > 0 && (
            <div className="text-gray-500 font-semibold">
              Removed Components
            </div>
          )}

        {item.components
          ?.filter(
            (component: OrderComponent) => component.quantity_servings == 0
          ) // show only removed components
          .map((component: OrderComponent, i: number) => (
            <div key={i} className="flex space-x-2">
              <div className="text-gray-500">
                {"No " + component.name}
                {component.upcharge &&
                  component.upcharge > 0 &&
                  " - $" + (component.upcharge! / 100).toFixed(2)}
              </div>
              <div
                className="flex h-full align-middle cursor-pointer"
                onClick={() => {
                  // Find the actual index of this component in the original components array
                  const componentIndex = item.components?.findIndex(
                    (c: OrderComponent) =>
                      c.id === component.id
                  );

                  if (componentIndex === undefined || componentIndex === -1)
                    return;

                  const variant = menuItem?.variants.find(
                    (v) => v.item_id === item.item_id
                  );
                  const originalComponent = variant?.components?.find(
                    (c) => c.id === component.id
                  );

                  updateItem(
                    {
                      ...item,
                      components: item.components?.map(
                        // set the quantity back to its original
                        (c: OrderComponent, i) =>
                          i === componentIndex // for the component we're updating
                            ? {
                                ...c,
                                quantity_servings:
                                  originalComponent?.servings_per_item || 0,
                              } // set the quantity to the original quantity
                            : c
                      ),
                    },
                    index
                  );
                }}
              >
                <Xmark
                  className="icon"
                  width={16}
                  height={24}
                  strokeWidth={2.2}
                />
              </div>
            </div>
          ))}
      </div>

      {item.comments && (
        <div className=" text-gray-500">
          <strong>Instructions:</strong> {item.comments}
        </div>
      )}
    </div>
  );
}
