# SalonMate - Professional Barber Management

## Overview
SalonMate is a professional barber shop management application built with React, TypeScript, and Vite. It provides tools for barbers, managers, and owners to manage their salon operations including client sessions, staff management, store management, and cash operations.

## Project Structure
- `/` - Root contains main app files (App.tsx, index.tsx, types.ts, constants.ts)
- `/components/` - React components for different features
  - `LoginPage.tsx` - Staff login and demo mode
  - `ClockPanel.tsx` - Clock in/out functionality
  - `ClientSearch.tsx` - Client lookup
  - `ActiveSessionView.tsx` - Active session management
  - `HistoryView.tsx` - Session history
  - `StoreManagement.tsx` - Store management (Owner only)
  - `StaffManagement.tsx` - Staff management (Owner only)
  - `CashManagement.tsx` - Cash/Galla management
  - `ClientPortal.tsx` - Client-facing portal
- `/services/` - Service integrations
  - `geminiService.ts` - Google Gemini AI integration
- `/utils/` - Utility functions

## Tech Stack
- React 19
- TypeScript
- Vite (build tool)
- Tailwind CSS (via CDN)
- Lucide React (icons)
- Google Gemini AI (optional features)

## Development
- Run `npm run dev` to start the development server on port 5000
- The app uses Tailwind CSS from CDN for styling
- State is persisted in localStorage

## Features
- Multi-role support (Owner, Manager, Barber)
- Clock in/out and break tracking
- Client session management
- Service tracking and payment processing
- Store and staff management
- Cash drawer operations
- Online client portal for check-ins

## Environment Variables
- `GEMINI_API_KEY` - Optional Google Gemini API key for AI features
