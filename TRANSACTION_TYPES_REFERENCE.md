# Transaction Types Reference

## Inventory Transaction Types

Your system has the following transaction types configured:

| ID | Name | Description | Use Case |
|----|------|-------------|----------|
| 1 | Initial Stock | Setting up initial inventory levels | When first adding ingredients to a location |
| 2 | Sale | Stock consumed by customer orders | Automatic deduction when orders are processed |
| 3 | Stock Received | Stock added from supplier deliveries | Use when receiving shipments |
| 4 | Preparation | Stock used to prepare components | Automatic when prepping components |
| 5 | Waste | Stock lost due to spoilage, damage, etc. | Use when logging waste |
| 6 | Adjustment | Manual stock adjustments | For corrections or cycle counts |
| 8 | Depletion | Stock exhausted/empty | When stock reaches zero |

## Updated Implementation

The CRUD functions should use these transaction type IDs:

```typescript
// In receiveStockComplete function
transaction_type_id: 3, // Stock Received

// In logWasteComplete function  
transaction_type_id: 5, // Waste

// In prepComponentComplete function
transaction_type_id: 4, // Preparation
```

## Supplier Order Statuses

Your supplier order statuses table appears to be empty. You may want to add some standard statuses:

```sql
INSERT INTO staging.supplier_order_statuses (name) VALUES 
('Pending'),
('Submitted'), 
('Confirmed'),
('Shipped'),
('Delivered'),
('Cancelled');
```

This will enable proper order status tracking in your supplier order management. 