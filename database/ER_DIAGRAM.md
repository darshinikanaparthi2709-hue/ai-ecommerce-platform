# ER Diagram — NovaCart AI
```mermaid
erDiagram
  USERS ||--o| CARTS : "owns"
  USERS ||--o{ ORDERS : "places"
  USERS ||--o{ REVIEWS : "writes"
  CATEGORIES ||--o{ PRODUCTS : "groups"
  CARTS ||--o{ CART_ITEMS : "holds"
  PRODUCTS ||--o{ CART_ITEMS : "in"
  ORDERS ||--o{ ORDER_ITEMS : "contains"
  ORDERS ||--|| PAYMENTS : "paid by"
  PRODUCTS ||--o{ ORDER_ITEMS : "ordered"
  PRODUCTS ||--o{ REVIEWS : "rated"
```
