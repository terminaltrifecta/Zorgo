import * as React from "react";
import {
  Html,
  Head,
  Body,
  Container,
  Section,
  Row,
  Column,
  Heading,
  Text,
  Hr,
  Img,
  Preview,
  Tailwind,
} from "@react-email/components";
import type { EmailTemplateProps, EmailOrderItem, EmailSelection } from "./types";

export function OrderConfirmationTemplate({
  customerName,
  restaurant,
  orderItems,
  subtotal,
  tax,
  total,
  readyTime,
  orderNumber,
}: EmailTemplateProps) {
  const previewText = `Your order at ${restaurant.name} has been confirmed!`;

  return (
    <Html lang="en">
      <Head />
      <Preview>{previewText}</Preview>
      <Tailwind>
        <Body className="bg-gray-50 font-sans">
          <Container className="bg-white mx-auto my-8 px-6 py-8 rounded-lg shadow-lg max-w-2xl">
            {/* Header Section */}
            <Section className="text-center mb-8">
              {restaurant.logoUrl && (
                <Img
                  src={restaurant.logoUrl}
                  alt={`${restaurant.name} Logo`}
                  className="mx-auto mb-4"
                  width="120"
                  height="80"
                />
              )}
              <Heading className="text-3xl font-bold text-gray-900 mb-2">
                Order Confirmed!
              </Heading>
              <Text className="text-lg text-gray-600 mb-4">
                Thank you for your order, {customerName}
              </Text>
              <Text className="text-sm text-gray-500">
                Order #{orderNumber} • {restaurant.name}
              </Text>
              <Text className="text-sm text-gray-500 mb-0">
                {restaurant.locationName}
              </Text>
            </Section>

            {/* Order Items Section */}
            <Section className="mb-8">
              <Heading className="text-xl font-semibold text-gray-900 mb-4 border-b border-gray-200 pb-2">
                Your Order
              </Heading>
              
              {orderItems.map((item, index) => (
                <OrderItemDisplay key={index} item={item} />
              ))}
            </Section>

            {/* Order Total Section */}
            <Section className="mb-8">
              <Hr className="border-gray-200 my-6" />
              
              <Row className="mb-2">
                <Column className="text-right">
                  <Text className="text-gray-600 mb-1">Subtotal:</Text>
                </Column>
                <Column className="text-right w-20">
                  <Text className="font-medium mb-1">${(subtotal / 100).toFixed(2)}</Text>
                </Column>
              </Row>
              
              <Row className="mb-2">
                <Column className="text-right">
                  <Text className="text-gray-600 mb-1">Tax:</Text>
                </Column>
                <Column className="text-right w-20">
                  <Text className="font-medium mb-1">${(tax / 100).toFixed(2)}</Text>
                </Column>
              </Row>
              
              <Row className="border-t border-gray-200 pt-2">
                <Column className="text-right">
                  <Text className="text-lg font-bold text-gray-900 mb-1">Total:</Text>
                </Column>
                <Column className="text-right w-20">
                  <Text className="text-lg font-bold text-gray-900 mb-1">
                    ${(total / 100).toFixed(2)}
                  </Text>
                </Column>
              </Row>
            </Section>

            {/* Ready Time Section */}
            <Section className="bg-gray-50 p-4 rounded-lg mb-8">
              <Row>
                <Column className="text-center">
                  <Text className="text-lg font-semibold text-gray-900 mb-1">
                    Ready Time
                  </Text>
                  <Text className="text-xl font-bold" style={{ color: restaurant.primaryColor || "#059669" }}>
                    {readyTime}
                  </Text>
                </Column>
              </Row>
            </Section>

            {/* Contact Information */}
            {(restaurant.address || restaurant.phone) && (
              <Section className="mb-8">
                <Heading className="text-lg font-semibold text-gray-900 mb-3">
                  Location Details
                </Heading>
                {restaurant.address && (
                  <Text className="text-gray-600 mb-1">{restaurant.address}</Text>
                )}
                {restaurant.phone && (
                  <Text className="text-gray-600 mb-1">Phone: {restaurant.phone}</Text>
                )}
              </Section>
            )}

            {/* Footer */}
            <Hr className="border-gray-200 my-6" />
            <Section className="text-center">
              <Text className="text-sm text-gray-500 mb-2">
                Thank you for choosing {restaurant.name}!
              </Text>
              <Text className="text-xs text-gray-400">
                Powered by Zorgo - Supporting local businesses
              </Text>
            </Section>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}

// Component to render individual order items
function OrderItemDisplay({ item }: { item: EmailOrderItem }) {
  return (
    <Section className="mb-6 pb-4 border-b border-gray-100 last:border-b-0">
      <Row className="mb-2">
        <Column>
          <Text className="font-semibold text-gray-900 mb-1">
            {item.quantity}x {item.name}
          </Text>
          {item.notes && (
            <Text className="text-sm text-gray-600 italic mb-2">
              Note: {item.notes}
            </Text>
          )}
        </Column>
        <Column className="text-right w-20">
          <Text className="font-semibold text-gray-900 mb-1">
            ${(item.totalPrice / 100).toFixed(2)}
          </Text>
        </Column>
      </Row>

      {/* Rule Selections */}
      {item.selections.length > 0 && (
        <Section className="ml-4">
          {item.selections.map((selection, index) => (
            <SelectionDisplay key={index} selection={selection} />
          ))}
        </Section>
      )}

      {/* Attached Items (combos, etc.) */}
      {item.attachedItems && item.attachedItems.length > 0 && (
        <Section className="ml-4 mt-2">
          <Text className="text-sm font-medium text-gray-700 mb-2">Includes:</Text>
          {item.attachedItems.map((attachedItem, index) => (
            <OrderItemDisplay key={index} item={attachedItem} />
          ))}
        </Section>
      )}
    </Section>
  );
}

// Component to render rule selections
function SelectionDisplay({ selection }: { selection: EmailSelection }) {
  return (
    <Section className="mb-2">
      <Text className="text-sm font-medium text-gray-700 mb-1">
        {selection.ruleName}:
      </Text>
      {selection.items.map((item, index) => (
        <Row key={index} className="ml-2">
          <Column>
            <Text className="text-sm text-gray-600 mb-1">
              {item.quantity > 1 ? `${item.quantity}x ` : ""}{item.name}
            </Text>
          </Column>
          {item.upcharge > 0 && (
            <Column className="text-right w-16">
              <Text className="text-sm text-gray-600 mb-1">
                +${(item.upcharge / 100).toFixed(2)}
              </Text>
            </Column>
          )}
        </Row>
      ))}
    </Section>
  );
}

export default OrderConfirmationTemplate;