
# Modifying Orders on the POS

Client flow:
```mermaid
flowchart TD

    a1[User clicks 'Modify Order'] -->
    
    a2[Order is loaded into CartStore with a non-null order-id] -->
    
    a3[Changes to order modify cart (as normal)] -->
    
    a4['Save changes' button is clicked]
    
    a4 --> actions

    subgraph actions["Save changes side effects"]
        direction LR
        a5[Send POST /orders/modify]
        a6[OrderStore updated to match store]
        a7[CartStore.cart is cleared]
    end

    a5 --> a8{Server Response}
    
    a8{Server Response}
    
    a8 -- Success --> a9[Generate receipt with diff and print @ kitchen]
    
    a9 --> a10[Apply OrderStore.order = new_order]
    
    a10 --> a11{Subtotal decreased?}
        a11 -- Yes --> a11a[Show modal suggesting user refund. On confirm, perform refund]

    a8 -- Failure --> a13[OrderStore order falls back to attached version]

    a12(We're done! :)
    
    a11 -- No --> a12
    a11a --> a12
    a13 --> a12
```

Server flow:
```mermaid
flowchart TD
    b1([Incoming POST /orders/modify]) -->
    b2[Pull order from db via order_id] -->
    b3{Different than attached order?}
        b3 -- No --> b3a[Do nothing. Return success]
        b3 -- Yes --> b3b[Add things in the diff to the database (items, modifications, name, etc)]
        b3b --> b5{Price changed?}
            b5a[Update order status accordingly]
            b5 -- Increased --> b5a
            b5 -- decreased --> b5a

    b6[Return success, new_order?, and diff?]
    b5 -- No --> b6
    b5a --> b6
```
