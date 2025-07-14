# Zorgo Packages

This directory contains shared packages used across the Zorgo monorepo applications.

## 📦 Available Packages

### `@zorgo/shared`

Contains shared TypeScript interfaces and types used across all applications.

**Interfaces organized by domain:**

- **Cart**: `OrderedItemData`, `ModificationData`, `CartState`, `MenuItemData`, `CategoryData`
- **Promotion**: `PromotionData`, `PromotionTypes`, `PromoValidationResult`
- **Payment**: `CustomerData`, `PostData`, `LocationData`, `LocationHoursData`

**Flexible Import Options:**

```typescript
// Option 1: Import everything (convenience)
import { OrderedItemData, PromotionData } from "@zorgo/shared";

// Option 2: Import from specific interface files (direct)
import { OrderedItemData } from "@zorgo/shared/interfaces/cart";
import { PromotionData } from "@zorgo/shared/interfaces/promotion";

// Option 3: Import entire interface modules
import * as CartInterfaces from "@zorgo/shared/interfaces/cart";

// Option 4: Any folder structure you create
import { NewInterface } from "@zorgo/shared/newFolder/newFile";
```

### `@zorgo/utils`

Contains shared utility functions used across applications.

**Available utilities:**

- **Payment**: `calculateCartPrice`, `validatePromoCode`

**Flexible Import Options:**

```typescript
// Option 1: Import everything (convenience)
import { calculateCartPrice, validatePromoCode } from "@zorgo/utils";

// Option 2: Import from specific utility files (direct)
import { calculateCartPrice } from "@zorgo/utils/payment/calculateCartPrice";
import { validatePromoCode } from "@zorgo/utils/payment/validatePromoCode";

// Option 3: Import from category modules
import { calculateCartPrice } from "@zorgo/utils/payment";

// Option 4: Any folder structure you create
import { dbQuery } from "@zorgo/utils/database/queries";
import { sendEmail } from "@zorgo/utils/email/sender";
import { validateToken } from "@zorgo/utils/auth/validation";
```

### `@zorgo/ui`

Contains shared UI components (existing package).

## 🚀 Using in Applications

### React Native (`zorgo_app`)

```typescript
import { OrderedItemData } from "@zorgo/shared";
import { calculateCartPrice } from "@zorgo/utils/payment/calculateCartPrice";
```

### Next.js (`zorgo_site`, `amigosstreettacos`)

```typescript
import { PromotionData } from "@zorgo/shared/interfaces/promotion";
import { validatePromoCode } from "@zorgo/utils/payment/validatePromoCode";
```

### Vercel Functions (`zorgo_backend`)

```typescript
import { OrderedItemData } from "@zorgo/shared";
import { calculateCartPrice, validatePromoCode } from "@zorgo/utils";
```

## 📁 Package Structure

```
packages/
├── shared/                    # Shared interfaces and types
│   ├── interfaces/            # ✨ Auto-exported via wildcard
│   │   ├── cart.ts
│   │   ├── promotion.ts
│   │   ├── payment.ts
│   │   └── index.ts          # Optional convenience re-exports
│   ├── [any-folder]/          # ✨ Any new folder auto-works
│   │   └── [any-file].ts     # ✨ Any new file auto-exported
│   ├── index.ts              # Optional convenience re-exports
│   ├── package.json          # Uses universal wildcard exports
│   └── tsconfig.json
├── utils/                     # Shared utility functions
│   ├── payment/               # ✨ Auto-exported via wildcard
│   │   ├── calculateCartPrice.ts
│   │   ├── validatePromoCode.ts
│   │   └── index.ts               # Optional convenience re-exports
│   ├── [any-folder]/          # ✨ Any new folder auto-works
│   │   └── [any-file].ts     # ✨ Any new file auto-exported
│   ├── index.ts              # Optional convenience re-exports
│   ├── package.json          # Uses universal wildcard exports
│   └── tsconfig.json
└── ui/                        # Existing UI components
```

## ✨ Key Benefits

### 🔥 **Universal Zero Maintenance**

- **No need to update package.json** when adding new files OR folders
- **No need to maintain index.ts files** (they're optional convenience only)
- **New folders and files are automatically available** for import
- **Works with any organizational structure** you choose

### 🎯 **Flexible Import Patterns**

- Import everything: `from "@zorgo/shared"`
- Import specific files: `from "@zorgo/shared/interfaces/cart"`
- Import categories: `from "@zorgo/utils/payment"`
- Import any structure: `from "@zorgo/utils/database/queries"`

### 📦 **Auto-Discovery Examples**

When you add any new folder/file structure, it's immediately available:

```typescript
// Add: packages/shared/user/profile.ts
import { UserProfile } from "@zorgo/shared/user/profile";

// Add: packages/utils/database/queries.ts
import { getUserById } from "@zorgo/utils/database/queries";

// Add: packages/utils/auth/validation.ts
import { validateToken } from "@zorgo/utils/auth/validation";

// Add: packages/utils/email/templates.ts
import { welcomeEmail } from "@zorgo/utils/email/templates";
```

## 🔧 Adding New Interfaces or Utils

### Adding a new interface category:

1. **Just create the folder!** `packages/shared/user/`
2. **Create your files!** `packages/shared/user/profile.ts`
3. **Export your interfaces** from the file
4. **Import directly**: `import { UserProfile } from "@zorgo/shared/user/profile"`
5. **No maintenance required** ✨

### Adding a new utility category:

1. **Just create the folder!** `packages/utils/database/`
2. **Create your files!** `packages/utils/database/queries.ts`
3. **Export your functions** from the file
4. **Import directly**: `import { getUserById } from "@zorgo/utils/database/queries"`
5. **No maintenance required** ✨

## 📦 Installation

After adding dependencies to your app's `package.json`:

```bash
pnpm install
```

The workspace dependencies will be automatically linked via pnpm workspaces.
