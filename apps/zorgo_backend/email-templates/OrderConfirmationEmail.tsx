import {
  Body,
  Column,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Img,
  Preview,
  Row,
  Section,
  Tailwind,
  Text,
} from "@react-email/components";
import * as React from "react";

// Order interfaces - using the same structure as main_service
interface Customer {
  first_name: string;
  last_name: string;
  phone: string;
  email?: string;
}

interface OrderItem {
  item_id: number;
  quantity: number;
  price: number;
  selections?: RuleSelection[];
  notes?: string;
}

interface RuleSelection {
  rule_id: number;
  selections: Selection[];
}

interface Selection {
  type: "item" | "component";
  id: number;
  quantity: number;
  upcharge: number;
}

interface Order {
  customer: Customer;
  location_id: number;
  method_id: number;
  type_id: number;
  items: OrderItem[];
  requested_time?: number;
}

interface OrderConfirmationEmailProps {
  order: Order;
  restaurant: {
    name: string;
    locationName: string;
    address?: string;
  };
  subtotal: number;
  tax: number;
  total: number;
  orderNumber: string;
}
const baseUrl = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : "https://localhost:3002";

export const OrderConfirmationEmail = ({
  order,
  restaurant,
  subtotal,
  tax,
  total,
  orderNumber,
}: OrderConfirmationEmailProps) => {
  const customerName = `${order.customer.first_name} ${order.customer.last_name}`;
  const readyTime = order.requested_time 
    ? new Date(order.requested_time * 1000).toLocaleTimeString() 
    : "Soon";
  const previewText = `Order at ${restaurant.name} was successful!`;
  return (
    <Html>
      {" "}
      <Head /> <Preview>{previewText}</Preview>{" "}
      <Tailwind>
        {" "}
        <Body className="bg-white my-auto mx-auto font-sans px-2 text-center">
          {" "}
          <Container className="border border-solid border-[#eaeaea] rounded my-[40px] mx-auto p-[20px] max-w-[465px]">
            {" "}
            <Section className="mt-[32px]">
              {" "}
              <Img
                src={`${baseUrl}/static/assets/amigoslogo.png`}
                width="100"
                height="80"
                alt="Amigos Street Tacos"
                className="my-0 mx-auto"
              />{" "}
            </Section>{" "}
            <Heading className="text-black text-[24px] font-normal text-center p-0 my-[30px] mx-0">
              {" "}
              We have received your order for <strong>
                {restaurant.name}
              </strong>{" "}
              at <strong>{restaurant.locationName}</strong>{" "}
            </Heading>{" "}
            <Text className="text-black text-[14px] leading-[24px]">
              {" "}
              Hello {customerName}.{" "}
            </Text>{" "}
            <Section>
              {" "}
              {order.items.map((item, index) => {
                const itemTotal = item.price * item.quantity;
                const selectionsTotal = item.selections?.reduce((sum, ruleSelection) => {
                  return sum + ruleSelection.selections.reduce((selSum, selection) => {
                    return selSum + (selection.upcharge * selection.quantity);
                  }, 0);
                }, 0) || 0;
                
                return (
                  <Section key={index} className="m-2 border-2 border-black">
                    {" "}
                    <Text className="m-0">
                      {" "}
                      {item.quantity} x <strong>Item {item.item_id}</strong> - ${" "}
                      {((itemTotal + selectionsTotal) / 100).toFixed(2)}{" "}
                    </Text>{" "}
                    {item.notes && (
                      <Text className="m-0">
                        {" "}
                        <em>{item.notes}</em>{" "}
                      </Text>
                    )}{" "}
                    <Section>
                      {" "}
                      {item.selections?.map((ruleSelection, ruleIndex) => (
                        <div key={ruleIndex}>
                          <Text className="m-0 font-semibold">Rule {ruleSelection.rule_id}:</Text>
                          {ruleSelection.selections.map((selection, selIndex) => (
                            <Row key={selIndex}>
                              {" "}
                              <Text className="m-0 ml-2">
                                {" "}
                                {selection.quantity}x {selection.type} {selection.id}{" "}
                                {selection.upcharge > 0 &&
                                  " - $" + (selection.upcharge / 100).toFixed(2)}{" "}
                              </Text>{" "}
                            </Row>
                          ))}
                        </div>
                      ))}{" "}
                    </Section>{" "}
                    <Hr className="border border-solid border-[#eaeaea]  mx-0 w-full" />{" "}
                  </Section>
                );
              })}{" "}
            </Section>{" "}
            <Section className="">
              {" "}
              <Text className="text-lg m-0">
                {" "}
                Subtotal: ${(subtotal / 100).toFixed(2)}{" "}
              </Text>{" "}
              <Text className="text-lg m-0">
                {" "}
                Tax: ${(tax / 100).toFixed(2)}{" "}
              </Text>{" "}
              <Text className="text-lg m-0">
                {" "}
                <strong>Total:</strong> $
                {(total / 100).toFixed(2)}{" "}
              </Text>{" "}
            </Section>{" "}
            <Hr className="border border-solid border-[#eaeaea] my-[26px] mx-0 w-full" />{" "}
            <Section className="text-center">
              {" "}
              <table className="w-full">
                {" "}
                <tr className="w-full">
                  {" "}
                  <td align="center">
                    {" "}
                    <Img
                      alt="Amigos Street Tacos Logo"
                      height="42"
                      src={`${baseUrl}/static/assets/amigoslogo.png`}
                    />{" "}
                  </td>{" "}
                </tr>{" "}
                <tr>
                  {" "}
                  <td align="center">
                    {" "}
                    <Text className="m-0 font-bold">
                      {" "}
                      Online ordering system locally developed by Zorgo.{" "}
                    </Text>{" "}
                    <Text className="m-0 text-gray-500">
                      {" "}
                      Continue ordering online to support local businesses!{" "}
                    </Text>{" "}
                    <Text className="m-0 font-bold">
                      {" "}
                      Your order will be ready at {readyTime}!{" "}
                    </Text>{" "}
                  </td>{" "}
                </tr>{" "}
              </table>{" "}
            </Section>{" "}
          </Container>{" "}
        </Body>{" "}
      </Tailwind>{" "}
    </Html>
  );
};
export default OrderConfirmationEmail;
