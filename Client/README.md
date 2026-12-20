# ProcureX – Enterprise Procurement Management System

**"Intelligent Procurement. Complete Control."**

ProcureX is an integrated **Enterprise Resource Planning (ERP) / Procurement Management & Supply Chain Platform** transformed from the existing repository architecture while strictly preserving its MERN technology stack, directory structure, and non-destructive database design.

---

## 1. Project Overview

ProcureX centralizes organizational purchasing operations across the complete **Source-to-Pay (S2P)** lifecycle—from employee purchase requisitions, configurable multi-tier approvals, and departmental budget guardrails to competitive RFQ sourcing, quotation comparison, GST-accurate Purchase Orders, Goods Receipt Notes (GRN), inventory tracking, automated Three-Way Invoice Matching, supplier payments, contracts, and immutable audit trails.

## 2. Problem Statement

Legacy or fragmented purchasing workflows rely on spreadsheets, emails, and disconnected approval chains—causing duplicate supplier invoices, unapproved spend, manual GST calculation errors, lack of visibility into physically available vs. ordered stock, and weak segregation of duties.

## 3. Proposed Solution

ProcureX unifies employees, department managers, procurement teams, finance controllers, and administrators inside one role-based web application backed by a MongoDB + Express 5 REST API with server-side RBAC, transactional integrity, and precision monetary rounding.

## 4. Core Features

- **Enterprise Procurement Dashboard**: Live MongoDB aggregations for 12 KPIs, monthly/departmental/supplier spend charts, delivery alerts, pending approvals, and activity feeds.
- **Supplier Management & Onboarding**: Vendor registration, GSTIN/PAN/bank verification workflow (restricted bank visibility by role), document uploads, activation/deactivation guards, and dynamic OTD/quality performance scorecards.
- **Purchase Requisitions (PR)**: Multi-item builder, catalog item picker, priority & justification, file attachments, draft editing, cancellation, approval history, and 1-click conversion to PO.
- **RFQ & Quotation Comparison**: Invite verified active suppliers, record quotations, and compare unit/total price, GST, discounts, delivery days, payment terms, warranty, and quality side-by-side with mandatory selection justification.
- **Purchase Orders (PO)**: Unique `PO-YYYY-XXXX` numbering, CGST/SGST & IGST support, discounts, TDS, tax-inclusive/exclusive calculation, immutable change/approval logs, and print-ready PO views.
- **Products, Materials & Goods Receipts (GRN)**: SKU catalog, physical stock vs. open orders separation, stock movements (`received`, `issued`, `adjustment`), reorder/low-stock alerts, partial GRNs, and cumulative receipt validation.
- **Supplier Invoices & Three-Way Matching**: Duplicate `(supplier, invoiceNumber)` prevention, automated PO vs. GRN vs. Invoice variance engine against configurable tolerance %, and strict blocking of mismatched invoice approvals.

## 5. Enterprise Modules

- **Budget Management**: Departmental budgets by financial period tracking Allocated, Committed, Actual Spent, and Available balances with modification history and threshold alerts.
- **Contract Management**: Master supplier agreements with automated `Expiring Soon` (30-day window) and `Expired` status tracking.
- **Payment Management**: Partial and full payment settlement recording against approved invoices with UTR/reference tracking and outstanding balance updates.
- **Approval Matrix**: Configurable amount/department/category approval tiers and strict separation-of-duties (preventing self-approval).
- **Audit Trail**: Immutable read-only logging of logins, role changes, approvals, POs, GRNs, invoices, payments, and budget edits.
- **Notifications & Procurement Calendar**: Real-time alerts and unified timeline of PO deliveries, RFQ deadlines, contract expirations, and invoice due dates.
- **ProcureX AI Copilot**: Integrated `@google/genai` assistant for RFQ criteria, GST rules, and procurement guidance.

## 6. Procurement Lifecycle

1. Employee submits a Purchase Requisition → 2. Configurable Approval Matrix checks role & department budget → 3. Procurement Manager creates RFQ and invites verified suppliers → 4. Suppliers submit Quotations → 5. Side-by-side evaluation & justified award → 6. Purchase Order generated & approved (budget committed) → 7. PO issued to supplier → 8. Goods Receipt Note recorded & inspected (physical stock incremented by accepted qty, supplier rating updated) → 9. Supplier Invoice recorded & 3-Way Matched against PO + GRN → 10. Finance approves invoice (budget moves from committed to actual spent) → 11. Partial/full Payment recorded → 12. Analytics & Audit logs updated.

## 7. User Roles & Access Control

- **Super Admin (`super_admin`)**: Full governance, user & department management, approval matrix rules, organization settings, and all procurement/finance modules.
- **Procurement Manager (`procurement_manager`)**: Suppliers, RFQs, quotation comparison, Purchase Orders, Products, Stock, and GRNs.
- **Department Manager (`department_manager`)**: Departmental requisitions, scoped approvals, and departmental budgets/reports.
- **Employee / Requester (`employee`)**: Create/submit personal requisitions and track status.
- **Finance Manager (`finance_manager`)**: Invoices, Three-Way Matching, Payments, Budgets, Contracts, and Audit Logs.

*(Legacy FixFlow `admin` and `user` database roles remain non-destructively mapped to `super_admin` and `employee`.)*

## 8. Technology Stack Actually Used

- **Frontend (`Client/`)**: React 19, Vite 8, Tailwind CSS v4, `@base-ui/react`, `react-router-dom` v7, `axios`, `react-hook-form`, `zod`, `lucide-react`.
- **Backend (`backend/`)**: Node.js (ESM), Express 5, Mongoose 9 (MongoDB), `jsonwebtoken` (HTTP-only cookies), `bcryptjs`, `multer`, `cloudinary`, `helmet`, `cors`, `cookie-parser`, `express-rate-limit`, `sanitize-html`, `winston`, `@google/genai`, `socket.io`.
- **Testing**: Jest 30 & Supertest 7 (`backend/tests/user.test.js`).

## 9. Existing Project Structure

```text
├── Client/
│   ├── public/
│   │   ├── favicon.svg
│   │   └── icons.svg
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── ui/ (button.jsx, card.jsx, input.jsx, label.jsx)
│   │   │   ├── About.jsx (Invoices, 3-Way Matching, Payments, Budgets)
│   │   │   ├── Counter.jsx (Products, Goods Receipts, Stock)
│   │   │   ├── ErrorBoundry.jsx
│   │   │   ├── Footer.jsx
│   │   │   ├── GeminiChat.jsx (ProcureX AI Copilot)
│   │   │   ├── Navbar.jsx
│   │   │   ├── Settings.jsx (Approvals, Notifications, Profile, Org Settings)
│   │   │   ├── Sidebar.jsx
│   │   │   ├── UserCard.jsx (Purchase Orders)
│   │   │   ├── UserDeatils.jsx (Purchase Requisitions)
│   │   │   ├── UserForm.jsx (Suppliers & Onboarding)
│   │   │   ├── UserInput.jsx (RFQ & Quotation Comparison)
│   │   │   └── Users.jsx (User & Department Management)
│   │   ├── lib/ (userSchema.js, utils.js)
│   │   ├── pages/ (Crash.jsx [Contracts, Reports, Audit, Calendar], DashBoard.jsx, Login.jsx, Register.jsx)
│   │   └── services/ (apiBaseUrl.js, socket.js, UserApi.jsx)
│   └── package.json
└── backend/
    ├── config/ (cloudinary.js, db.js, gemini.js)
    ├── controller/ (aiController.js, userController.js)
    ├── middleware/ (aiRateLimiter.js, authMiddleWare.js, errorHandler.js, roleMiddleWare.js, roleMiddlWare.js, socketAuth.js, upload.js, validateSchema.js)
    ├── model/ (user.js)
    ├── route/ (aiRouter.js, userRouter.js)
    ├── tests/ (user.test.js)
    ├── uploads/
    ├── utils/ (logger.js, sanitizeOutput.js, uploadToCloudinary.js)
    ├── app.js
    ├── server.js
    └── package.json
```

## 10. Installation & Environment Configuration

1. Install dependencies (existing `package.json` only):
   - Backend: `cd backend && npm install`
   - Frontend: `cd Client && npm install`
2. Configure `backend/.env`:
   - `PORT=5000`
   - `MONGO_URL=<your-mongodb-connection-string>`
   - `JWT_SECRET=<your-jwt-secret>`
   - `GEMINI_API_KEY=<your-google-gemini-api-key>`
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (optional; falls back to `backend/uploads/` if unset)

## 11. Running the Application

- **Backend**: `cd backend && npm run dev` (or `npm start`)
- **Frontend**: `cd Client && npm run dev`
- **Production Frontend Build**: `cd Client && npm run build`

## 12. API Overview

- **Auth & Users**: `/api/users/register`, `/api/users/login`, `/api/users/logout`, `/api/users/profile`, `/api/users`
- **Procurement Core (`/api/procurement/*`)**:
  - `/dashboard`, `/reports`, `/calendar`, `/notifications`, `/audit-logs`, `/settings`, `/departments`, `/approval-rules`, `/approvals/pending`, `/upload`, `/seed-demo`
  - `/suppliers`, `/suppliers/:id/onboarding`, `/suppliers/:id/documents`
  - `/products`, `/products/:id/stock-movement`, `/stock-movements`
  - `/requisitions`, `/requisitions/:id/submit`, `/requisitions/:id/decision`, `/requisitions/:id/cancel`
  - `/rfqs`, `/rfqs/:id/select-quotation`, `/quotations`
  - `/purchase-orders`, `/purchase-orders/:id/submit`, `/purchase-orders/:id/decision`, `/purchase-orders/:id/status`
  - `/goods-receipts`, `/invoices`, `/invoices/:id/three-way-match`, `/invoices/:id/verify`, `/payments`, `/budgets`, `/contracts`
- **AI Copilot**: `POST /api/ai/ask` (authenticated & rate-limited)

## 13. Testing Instructions

Run the Jest + Supertest integration suite (tests RBAC, supplier verification guards, requisition approvals, separation of duties, RFQ award justification, PO GST math, GRN stock updates, duplicate invoice detection, 3-way matching, and partial payments with safe cleanup):

```bash
cd backend
npm test
```

## 14. Security Features

- HTTP-only JWT cookie authentication (`authMiddleWare.js`)
- Backend role-based authorization (`roleMiddleWare.js`) with unauthorized access audit logging
- Separation-of-duties checks preventing self-approval on requisitions and purchase orders
- Input sanitization via `sanitize-html` (`sanitizeOutput.js`, `validateSchema.js`)
- Security headers (`helmet`), CORS with credentials, and AI rate-limiting (`express-rate-limit`)

## 15. Future Enhancements

- Multi-currency FX conversion tables alongside INR GST support
- Scheduled automated email reminders for expiring contracts and overdue invoices
- Automated E-Way bill / GST portal reconciliation export formats
