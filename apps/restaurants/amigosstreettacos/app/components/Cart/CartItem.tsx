import React from "react";
import NumberInput from "../numberInput/numberInput";
import { Xmark } from "iconoir-react";
import {
	calculateItemPrice,
	CartStore,
	Component,
	MenuItem,
	MenuStore,
	OrderComponent,
	OrderItem,
} from "@zorgo/shared";

// The CartItem functional component takes CartItemProps as props
export default function CartItem({
	item,
	index,
}: {
	item: OrderItem;
	index: number;
}) {
	const subtotal = calculateItemPrice(item);
	const tax = subtotal * 0.06;
	const total = subtotal + tax;

	const updateItem = CartStore((state) => state.updateItem);
	const removeItem = CartStore((state) => state.removeItem);
	const menu = MenuStore((state) => state.menu);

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
			<div className="">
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
									updateItem(
										{
											...item,
											components: item.components?.map( // set the quantity back to its original
												(c: OrderComponent, i) =>
													i === index // for the component we're updating
														? {
																...c,
																quantity_servings:
																	menu
																		.find(
																			(m: MenuItem) =>
																				m.item_id === item.item_id
																		)
																		?.components?.find(
																			(c: Component) =>
																				c.component_id ===
																				component.component_id
																		)?.servings_per_item || 0,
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
				<div className="text-sm text-gray-500">
					<strong>Instructions:</strong> {item.comments}
				</div>
			)}
		</div>
	);
}
