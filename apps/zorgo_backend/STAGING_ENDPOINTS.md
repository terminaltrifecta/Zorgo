# Staging Schema API Endpoints

This document describes the new staging API endpoints that work with the component-based staging schema instead of the traditional modification-based public schema.

## Overview

The staging endpoints provide parallel functionality to the existing endpoints but work with:

- Component-based item customization instead of modifications
- Customer info stored directly in temporary_orders
- An RPC function for streamlined order creation

## API Endpoints

### 1. Create Payment Intent (Staging)

**Endpoint**: `/api/services/create-payment-intent-staging`
**Method**: POST

**Request Body**:

```json
{
  "cart": {
    "items": [
      {
        "item_id": 1,
        "item_name": "Burger",
        "quantity": 2,
        "base_price": 1299,
        "comments": "No onions",
        "components": [
          {
            "component_id": 101,
            "component_name": "Extra Cheese",
            "quantity": 1,
            "price": 150
          }
        ]
      }
    ]
  },
  "time": 30,
  "promoCode": "WELCOME10",
  "locationId": "2",
  "paymentType": "POS",
  "franchiseId": 1,
  "customerInfo": {
    "firstName": "John",
    "lastName": "Doe",
    "email": "john@example.com",
    "phone": "5551234567"
  }
}
```

**Key Differences from Original**:

- Cart structure uses `components` instead of `modifications`
- Prices are in cents (integers) instead of dollars
- Customer info is optional and stored directly in temporary order
- Component quantities are separate from item quantities

### 2. Webhook (Staging)

**Endpoint**: `/api/services/webhook-staging`
**Method**: POST

**Functionality**:

- Processes Stripe webhook events for staging orders
- Calls the `create_customer_order_from_temp` RPC function
- Handles customer creation/lookup automatically
- Supports component-based order creation

## Cart Structure

### New Staging Cart Format:

```typescript
interface CartDataStaging {
  items: CartItemDataStaging[];
}

interface CartItemDataStaging {
  item_id: number;
  item_name: string;
  quantity: number;
  base_price: number; // Price in cents
  comments?: string;
  components: ComponentSelection[];
}

interface ComponentSelection {
  component_id: number;
  component_name: string;
  quantity: number;
  price: number; // Price in cents
}
```

## Temporary Orders Structure

The staging temporary_orders table stores customer information directly:

```json
{
  "temporary_order_id": 123,
  "cart": {
    /* CartDataStaging object */
  },
  "location_id": 2,
  "time_requested": 30,
  "promotion_id": null,
  "first_name": "John",
  "last_name": "Doe",
  "email": "john@example.com",
  "phone": "5551234567"
}
```

## RPC Function

The `create_customer_order_from_temp` function:

1. **Fetches temporary order** with customer info
2. **Creates/finds customer** by phone or email
3. **Creates order** in staging.orders
4. **Processes cart items** into staging.ordered_items
5. **Handles components** via staging.ordered_item_details
6. **Returns order ID** and success status

**Usage**:

```sql
SELECT create_customer_order_from_temp(123);
```

**Response**:

```json
{
  "success": true,
  "order_id": 456,
  "customer_id": 789,
  "total_price": 1599,
  "message": "Order created successfully from temporary order"
}
```

## Implementation Notes

1. **Component-Based Customization**: Instead of modifications, use components with individual quantities and prices
2. **Price Handling**: All prices are stored as integers in cents for precision
3. **Customer Management**: Customer info flows from temporary order through to final order
4. **Error Handling**: RPC function includes comprehensive error handling and rollback
5. **Schema Separation**: Staging endpoints use `staging.` schema tables exclusively

## Deployment Steps

1. **Deploy RPC Function**: Run the SQL in `rpc-functions/create_customer_order_from_temp.sql` in Supabase
2. **Configure Webhooks**: Set up webhook endpoint for staging environment
3. **Test Flow**: Verify temporary order → payment → webhook → final order creation
4. **Monitor**: Check logs for proper component handling and customer creation

## Migration from Public Schema

To migrate from the public schema endpoints:

1. **Convert Cart Format**: Transform modifications to components
2. **Update Price Format**: Convert dollar amounts to cents
3. **Include Customer Info**: Add customer data to payment intent request
4. **Use New Endpoints**: Point to staging endpoints instead of public ones
5. **Update Webhook URL**: Configure Stripe to use staging webhook

The staging endpoints provide a more streamlined, component-based approach to order processing while maintaining the same core Stripe payment flow.
