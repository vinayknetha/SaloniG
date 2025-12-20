# SalonMate - Professional Barber Management

## Overview
SalonMate is a professional barber shop management application built with React, TypeScript, and Vite. It provides features for staff management, client sessions, cash management, and store operations.

## Localization
The app is localized for Calicut (Kozhikode), Kerala, India:
- All currency displayed in Indian Rupees (₹/INR)
- Store locations in Kozhikode, Kerala
- Indian staff and client names
- Indian phone number formats
- Service prices in INR

## Tech Stack
- **Frontend**: React 19 with TypeScript
- **Backend**: Express.js with TypeScript
- **Database**: PostgreSQL (Neon)
- **Build Tool**: Vite
- **Styling**: Tailwind CSS (CDN)
- **AI Integration**: Google Gemini API (optional)

## Project Structure
```
/
├── components/          # React components
│   ├── ActiveSessionView.tsx
│   ├── CashManagement.tsx
│   ├── ClientPortal.tsx
│   ├── ClientSearch.tsx
│   ├── ClockPanel.tsx
│   ├── HistoryView.tsx
│   ├── LoginPage.tsx
│   ├── StaffManagement.tsx
│   └── StoreManagement.tsx
├── server/
│   └── index.ts         # Express API server
├── services/
│   └── geminiService.ts  # Gemini AI integration
├── utils/
│   └── time.ts
├── App.tsx              # Main application component
├── constants.ts         # App constants
├── index.html           # HTML entry point
├── index.tsx            # React entry point
├── types.ts             # TypeScript type definitions
├── vite.config.ts       # Vite configuration
└── package.json
```

## Database Schema
### Stores Table
- `id` (VARCHAR, PRIMARY KEY) - Store identifier
- `name` (VARCHAR) - Store name
- `address` (TEXT) - Full address
- `phone` (VARCHAR) - Contact phone number
- `is_active` (BOOLEAN) - Store status
- `manager_name` (VARCHAR) - Manager name
- `created_at`, `updated_at` (TIMESTAMP)

## API Endpoints
- `GET /api/stores` - List all stores
- `POST /api/stores` - Create new store (server generates ID)
- `PUT /api/stores/:id` - Update store
- `DELETE /api/stores/:id` - Delete store

## Running the Application
The app runs both backend (port 3001) and frontend (port 5000) with:
```bash
npm run dev
```

Vite proxies `/api` requests to the backend server.

## Configuration
- **Frontend Port**: 5000 (configured in vite.config.ts)
- **Backend Port**: 3001 (server/index.ts)
- **Host**: 0.0.0.0 (allows external access)
- **Allowed Hosts**: All hosts allowed for Replit proxy compatibility

## Optional: Gemini AI
To enable AI-powered style recommendations, set the `GEMINI_API_KEY` environment variable. The app works without it, providing default fallback messages.

## Deployment
Configured as a static site deployment:
- Build command: `npm run build`
- Output directory: `dist`
