# Component Recommendation Test - Location 1

- Generated: 2026-04-26T18:42:07.624444Z
- Location ID: 1
- Random seed: 20260426
- Eligible customers: 408
- Orders scanned at location: 916
- Known item overlap: 207

Each sample uses one random previous order item for a random eligible customer. Current modifications are reconstructed from `order_item_selected_components` plus inferred removals from `order_item_components` vs `item_components`. Recommendations with non-positive deltas are omitted.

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
  "removals": [
    {
      "action": "remove",
      "component_id": 16,
      "quantity": 1
    },
    {
      "action": "remove",
      "component_id": 17,
      "quantity": 1
    }
  ]
}
```

### 32D Recommendations

| Rank | Action | Component | Component ID | Rule ID | Option ID | Score | Delta | Quantity |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | remove | Guacamole | 29 | 23 | 147 | 0.236100 | 0.064553 | 1 |
| 2 | remove | Pico de Gallo | 28 | 23 | 141 | 0.235885 | 0.064338 | 1 |
| 3 | remove | Sour Cream | 27 | 23 | 140 | 0.233425 | 0.061878 | 1 |
| 4 | remove | Shredded Lettuce | 18 | 23 | 137 | 0.212139 | 0.040592 | 1 |
| 5 | remove | Salsa Verde | 30 | 23 | 142 | 0.210969 | 0.039422 | 1 |

### 128D Recommendations

| Rank | Action | Component | Component ID | Rule ID | Option ID | Score | Delta | Quantity |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | add | Grilled Chicken | 2 | 69 | 771 | 0.676949 | 0.053719 | 1 |
| 2 | add | French Fries | 15 | 23 | 149 | 0.654261 | 0.031031 | 1 |
| 3 | add | Mixed Cheese | 24 | 23 | 145 | 0.652812 | 0.029582 | 1 |
| 4 | add | Grilled Shrimp | 4 | 23 | 148 | 0.651086 | 0.027856 | 1 |
| 5 | remove | Salsa Verde | 30 | 23 | 142 | 0.650082 | 0.026852 | 1 |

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
| 1 | add | Flour Tortilla Small | 42 | 4 | 11 | 0.484430 | 0.055338 | 1 |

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
  "removals": []
}
```

### 32D Recommendations

| Rank | Action | Component | Component ID | Rule ID | Option ID | Score | Delta | Quantity |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | add | Corn Tortilla | 43 | 1 | 1 | 0.426609 | 0.088229 | 1 |

### 128D Recommendations

| Rank | Action | Component | Component ID | Rule ID | Option ID | Score | Delta | Quantity |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | add | Corn Tortilla | 43 | 1 | 1 | 0.514592 | 0.060720 | 1 |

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
| 1 | remove | Shredded Lettuce | 18 | 46 | 465 | 0.579958 | 0.069911 | 1 |
| 2 | add | Grilled Chicken | 2 | 73 | 791 | 0.549214 | 0.039167 | 1 |
| 3 | remove | Diced Onions | 21 | 46 | 463 | 0.533282 | 0.023234 | 1 |
| 4 | add | Carnitas | 3 | 73 | 792 | 0.525724 | 0.015677 | 1 |
| 5 | add | Salsa Verde | 30 | 46 | 469 | 0.519261 | 0.009213 | 1 |

### 128D Recommendations

| Rank | Action | Component | Component ID | Rule ID | Option ID | Score | Delta | Quantity |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | add | Carnitas | 3 | 73 | 792 | 0.607526 | 0.052058 | 1 |
| 2 | add | Grilled Chicken | 2 | 73 | 791 | 0.602474 | 0.047006 | 1 |
| 3 | add | Seasoned Ground Beef | 1 | 73 | 790 | 0.587984 | 0.032516 | 1 |
| 4 | remove | Diced Tomatoes | 19 | 46 | 464 | 0.571208 | 0.015740 | 1 |
| 5 | remove | Salsa Roja | 31 | 46 | 470 | 0.570425 | 0.014956 | 1 |
