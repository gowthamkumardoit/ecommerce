# Drape Cloud Functions

Background jobs + callable APIs for emails, back-in-stock alerts, and invoice PDFs.

## Prerequisites

1. **Firebase CLI** — `npm install -g firebase-tools`, then `firebase login`.
2. **Blaze (pay-as-you-go) plan** — Cloud Functions that make outbound network calls (email) require it. Upgrade at https://console.firebase.google.com/project/e-comm-div/usage.
3. **Resend account** — free tier is plenty for dev (https://resend.com). Verify a domain, grab an API key.

## Configure secrets

From this `functions/` directory, create a `.env` (see `.env.example`):

```
RESEND_API_KEY=re_xxx...
EMAIL_FROM=orders@yourdomain.com
EMAIL_FROM_NAME=Drape
STOREFRONT_URL=https://your-storefront.com
```

## Install & deploy

```bash
cd functions
npm install
npm run build
firebase deploy --only functions --project e-comm-div
```

## What's deployed

| Function | Trigger | Purpose |
|---|---|---|
| `onOrderCreated` | Firestore create `orders/{id}` | Sends order-placed email |
| `onOrderUpdated` | Firestore update `orders/{id}` | Sends shipped / delivered emails on status change |
| `onNewsletterSubscribed` | Firestore create `newsletter_subscribers/{id}` | Welcome email |
| `sendAbandonedCartEmail` | Callable (admin) | Sends recovery email for a specific cart |
| `onProductStockChanged` | Firestore update `products/{id}` | Fans out back-in-stock emails when stock 0→positive |
| `subscribeStockAlert` | Callable (public) | Adds email to a product's stock-alert subscriber list |
| `generateInvoice` | Callable (owner or admin) | Returns a branded PDF invoice (base64) |

## Email templates

Templates live in Firestore at `/email_templates/{type}`:
- `order_placed`, `order_shipped`, `order_delivered`, `welcome`, `abandoned_cart`, `back_in_stock`

Edit them in the admin panel at `/emails`. Functions fall back to sensible defaults if no template doc exists.

## Local emulation

```bash
npm run serve
```

This starts the Firebase emulators. Set `NEXT_PUBLIC_USE_FUNCTIONS_EMULATOR=1` in storefront/admin to point callables at `localhost:5001`.

## Audit

Every send writes a row to `/email_logs/{id}` with `{ to, subject, type, sent, error, meta, createdAt }`. View in Firestore console.
