# Component Recommendation Test - Location 1

- Generated: 2026-05-02T21:19:39.448165Z
- Location ID: 1 
- Random seed: 20260426
- Eligible customers: 408
- Orders scanned at location: 946
- Known order-item overlap: 1967

Each sample uses one random previous order item for a random eligible customer. Current modifications are reconstructed from `order_item_selected_components` plus inferred removals from `order_item_components` vs `item_components`. Recommendations with non-positive deltas are omitted. The 32D score is the user/item dot product; the 128D score is the user density log-probability for the edited item embedding.

## Sample 1: customer 532

- User key: `customer:532`
- Order ID: `788`
- Order item ID: `1817`
- Item: `8` Carne Asada Burrito
- Time placed: `2025-12-28T23:33:20.902+00:00`
- Current modifications JSON:

```json
{
  "additions": [
    {
      "action": "add",
      "component_id": 18,
      "quantity": 1,
      "rule_id": 23,
      "upcharge_price": 25
    },
    {
      "action": "add",
      "component_id": 20,
      "quantity": 1,
      "rule_id": 23,
      "upcharge_price": 25
    },
    {
      "action": "add",
      "component_id": 22,
      "quantity": 1,
      "rule_id": 23,
      "upcharge_price": 50
    },
    {
      "action": "add",
      "component_id": 28,
      "quantity": 1,
      "rule_id": 23,
      "upcharge_price": 75
    },
    {
      "action": "add",
      "component_id": 27,
      "quantity": 1,
      "rule_id": 23,
      "upcharge_price": 75
    },
    {
      "action": "add",
      "component_id": 23,
      "quantity": 1,
      "rule_id": 23,
      "upcharge_price": 100
    },
    {
      "action": "add",
      "component_id": 29,
      "quantity": 1,
      "rule_id": 23,
      "upcharge_price": 200
    },
    {
      "action": "add",
      "component_id": 30,
      "quantity": 1,
      "rule_id": 23,
      "upcharge_price": 50
    }
  ],
  "removals": []
}
```

### 32D Recommendations

| Rank | Action | Component | Component ID | Rule ID | Option ID | Score | Delta | Quantity |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | remove | Guacamole | 29 | 23 | 147 | -2.684727 | 1.902531 | 1 |
| 2 | remove | Pico de Gallo | 28 | 23 | 141 | -2.689966 | 1.897291 | 1 |
| 3 | remove | Salsa Verde | 30 | 23 | 142 | -3.668836 | 0.918421 | 1 |

### 128D Recommendations

| Rank | Action | Component | Component ID | Rule ID | Option ID | Score | Delta | Quantity |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | remove | Sour Cream | 27 | 23 | 140 | -393.633057 | 31.860474 | 1 |
| 2 | remove | Carne Asada | 5 | 69 | 773 | -394.538513 | 30.955017 | 1 |
| 3 | remove | Pico de Gallo | 28 | 23 | 141 | -403.347961 | 22.145569 | 1 |

## Sample 2: customer 1416

- User key: `customer:1416`
- Order ID: `2733`
- Order item ID: `7047`
- Item: `73` Carnitas Taco
- Time placed: `2026-03-22T01:14:47.556+00:00`
- Current modifications JSON:

```json
{
  "additions": [
    {
      "action": "add",
      "component_id": 43,
      "quantity": 1,
      "rule_id": 4,
      "upcharge_price": 0
    }
  ],
  "removals": []
}
```

### 32D Recommendations

| Rank | Action | Component | Component ID | Rule ID | Option ID | Score | Delta | Quantity |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| | No recommendations | | | | | | | |

### 128D Recommendations

| Rank | Action | Component | Component ID | Rule ID | Option ID | Score | Delta | Quantity |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| | No recommendations | | | | | | | |

## Sample 3: customer 286

- User key: `customer:286`
- Order ID: `463`
- Order item ID: `863`
- Item: `71` Carne Asada Taco
- Time placed: `2025-11-12T17:14:06.478+00:00`
- Current modifications JSON:

```json
{
  "additions": [],
  "removals": [
    {
      "action": "remove",
      "component_id": 5,
      "quantity": 1
    },
    {
      "action": "remove",
      "component_id": 20,
      "quantity": 1
    },
    {
      "action": "remove",
      "component_id": 21,
      "quantity": 1
    }
  ]
}
```

### 32D Recommendations

| Rank | Action | Component | Component ID | Rule ID | Option ID | Score | Delta | Quantity |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| | No recommendations | | | | | | | |

### 128D Recommendations

| Rank | Action | Component | Component ID | Rule ID | Option ID | Score | Delta | Quantity |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| | No recommendations | | | | | | | |

## Sample 4: customer 215

- User key: `customer:215`
- Order ID: `481`
- Order item ID: `917`
- Item: `70` Grilled Chicken Taco
- Time placed: `2025-11-15T02:24:23.096+00:00`
- Current modifications JSON:

```json
{
  "additions": [],
  "removals": [
    {
      "action": "remove",
      "component_id": 2,
      "quantity": 1
    },
    {
      "action": "remove",
      "component_id": 20,
      "quantity": 1
    },
    {
      "action": "remove",
      "component_id": 21,
      "quantity": 1
    }
  ]
}
```

### 32D Recommendations

| Rank | Action | Component | Component ID | Rule ID | Option ID | Score | Delta | Quantity |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | add | Corn Tortilla | 43 | 1 | 1 | 2.301881 | 1.498834 | 1 |

### 128D Recommendations

| Rank | Action | Component | Component ID | Rule ID | Option ID | Score | Delta | Quantity |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| | No recommendations | | | | | | | |

## Sample 5: customer 980

- User key: `customer:980`
- Order ID: `1437`
- Order item ID: `3632`
- Item: `31` Asada Fries
- Time placed: `2026-02-06T19:25:40.334+00:00`
- Current modifications JSON:

```json
{
  "additions": [
    {
      "action": "add",
      "component_id": 21,
      "quantity": 1,
      "rule_id": 46,
      "upcharge_price": 25
    },
    {
      "action": "add",
      "component_id": 19,
      "quantity": 1,
      "rule_id": 46,
      "upcharge_price": 25
    },
    {
      "action": "add",
      "component_id": 18,
      "quantity": 1,
      "rule_id": 46,
      "upcharge_price": 25
    },
    {
      "action": "add",
      "component_id": 20,
      "quantity": 1,
      "rule_id": 46,
      "upcharge_price": 25
    },
    {
      "action": "add",
      "component_id": 31,
      "quantity": 1,
      "rule_id": 46,
      "upcharge_price": 50
    }
  ],
  "removals": []
}
```

### 32D Recommendations

| Rank | Action | Component | Component ID | Rule ID | Option ID | Score | Delta | Quantity |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | add | Carnitas | 3 | 73 | 792 | 14.443761 | 2.501233 | 1 |
| 2 | add | Grilled Chicken | 2 | 73 | 791 | 13.508185 | 1.565658 | 1 |
| 3 | add | Bacon Bits | 7 | 46 | 473 | 13.413635 | 1.471107 | 1 |

### 128D Recommendations

| Rank | Action | Component | Component ID | Rule ID | Option ID | Score | Delta | Quantity |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | remove | Shredded Lettuce | 18 | 46 | 465 | -410.385101 | 18.571167 | 1 |
| 2 | remove | Salsa Roja | 31 | 46 | 470 | -415.452301 | 13.503967 | 1 |
| 3 | remove | Diced Tomatoes | 19 | 46 | 464 | -416.026398 | 12.929871 | 1 |
