import { useAppDispatch } from "@/lib/hooks";
import {
  removeFromCart,
  removeComponent,
  setInstructions,
  setQuantity,
} from "@/slices/cartSlice";
import React from "react";
import NumberInput from "../numberInput/numberInput";
import { Xmark } from "iconoir-react";
import { ComponentSelection } from "@/app/interfaces";

// The CartItem functional component takes CartItemProps as props
export default function CartItem({
  item_name,
  item_index,
  price,
  quantity,
  components,
  comments,
}: any) {
  const dispatch = useAppDispatch();

  const componentTotal = components.reduce((sum: number, component: ComponentSelection) => sum + (component.upcharge_price || 0), 0);
  const total = price + componentTotal;

  return (
    <div className="whiteBackground whiteBorder space-y-2 px-4 py-2 my-4">
      <div className="flex justify-between items-center">
        <div className="flex flex-col">
          <div className="cardTitle">{item_name}</div>{" "}
          {/* Display the name of the item as the card title */}
          <div className="cardTitle fw-light">
            {" "}
            ${((total / 100).toFixed(2))}
          </div>
        </div>
        <div className="d-flex">
          <NumberInput
            value={quantity}
            increase={() => {
              dispatch(
                setQuantity({
                  quantity: quantity + 1,
                  index: item_index
                })
              );
              console.log("increased!!");
            }}
            decrease={() => {
              dispatch(
                setQuantity({
                  quantity: quantity - 1,
                  index: item_index
                })
              );
            }}
          />
          {/* Display the price, formatted to two decimal places */}
          <div
            className="clickable ps-2"
            onClick={() => {
              dispatch(
                removeFromCart({ index: item_index })
              );
            }}
          >
            <Xmark className="icon" width={24} height={24} strokeWidth={2.2} />
          </div>
        </div>
      </div>

      <div className="">
        {components.map((component: ComponentSelection, i: number) => (
          <div key={i} className="flex space-x-2">
            {component.upcharge_price && component.upcharge_price > 0 && <div className="text-gray-600">
              ${(component.upcharge_price / 100).toFixed(2)}
            </div>}
            <div className="text-gray-500">
              {component.group_name && `${component.group_name}: `}
              {component.component_name}
              {component.upcharge_price && component.upcharge_price > 0 &&
                ` - $${(component.upcharge_price / 100).toFixed(2)}`}
            </div>
            <div className="flex h-full align-middle cursor-pointer"
              onClick={() => {
                dispatch(removeComponent({itemIndex: item_index, componentIndex: i}))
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

      {comments && (
        <div className="text-sm text-gray-500">
          <strong>Instructions:</strong> {comments}
        </div>
      )}
    </div>
  );
}
