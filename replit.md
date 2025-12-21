# SalonMate - Professional Barber Management

## Overview
SalonMate is a professional barber shop management application designed to streamline operations for businesses in the beauty and wellness industry. Built with React, TypeScript, and Vite, it offers comprehensive features for staff management, client session tracking, cash management (Galla), and overall store operations. The application is localized for Calicut (Kozhikode), Kerala, India, handling currency, store locations, names, phone formats, and service prices accordingly.

## User Preferences
I prefer simple language. I like functional programming. I want iterative development. Ask before making major changes. I prefer detailed explanations. Do not make changes to the folder Z. Do not make changes to the file Y.

## System Architecture

### UI/UX Decisions
The application uses Tailwind CSS for styling, ensuring a modern and responsive user interface. Localization features include displaying all currency in Indian Rupees (₹/INR), Indian staff and client names, Indian phone number formats, and service prices in INR, catering specifically to the Calicut (Kozhikode), Kerala region.

### Technical Implementations
- **Frontend**: React 19 with TypeScript, utilizing Vite as a build tool.
- **Backend**: Express.js with TypeScript, providing a robust API layer.
- **Database**: PostgreSQL, hosted on Neon, is used for persistent data storage.
- **AI Integration**: Optional integration with Google Gemini API for features like AI-powered style recommendations.
- **Project Structure**: The codebase is organized into logical directories for components, server-side logic, services, utilities, and core application files.

### Feature Specifications
- **Staff Management**: Comprehensive management of barber staff, including roles, assignments to stores, schedules, compensation, and performance tracking.
- **Client Session Management**: Tracking of client appointments and service history, including details like services rendered, payment amounts, and methods.
- **Cash Management (Galla)**: Features for managing cash operations, including cash advance requests and daily cash-in/cash-out tracking.
- **Store Operations**: Management of multiple store locations, including operational status, capacity, and contact information.
- **Daily Store Open/Close Workflow**: Critical daily operational workflow ensuring accountability and audit trails:
  - Each store can only be opened ONCE per day and closed ONCE per day
  - Opening requires: cash balance entry, responsibility acceptance checkbox
  - Closing requires: expected balance display (opening cash + day's cash transactions), actual cash count, variance calculation
  - Variance reason is required if actual differs from expected
  - Closing responsibility acceptance checkbox required
  - All data persisted to store_daily_operations table for audit trail
- **Business Administration**: Tools for managing business entities, subscription plans, user roles, and permissions.

### System Design Choices
- **API Endpoints**: A RESTful API is provided for managing stores, service history, appointments, and cash operations.
- **Database Schema**: A detailed PostgreSQL schema is designed to support various entities like `Stores`, `Service History`, `Business Entities`, `Subscription Plans`, `Business Owners/Partners`, `Roles`, `Users`, `User Roles`, `Permissions`, `Store Daily Operations`, `Staff`, `Staff Store Assignments`, `Service Categories`, `Cash Requests`, and `Cash Ops`. The schema includes fields for audit trails, soft deletes, and specific regional requirements.
- **Appointment Booking System**: 17 tables covering staff availability, appointments, online/phone booking, waitlist, recurring appointments, reminders, and analytics. The ClientPortal check-in flow saves data to the appointments table via API.
- **Authentication & Authorization**: The system incorporates `Users`, `Roles`, and `Permissions` tables to manage access control granularly, supporting various user types and privilege levels.
- **Deployment**: The application is configured for static site deployment, with a build command (`npm run build`) and an output directory (`dist`).

## External Dependencies
- **PostgreSQL (Neon)**: Relational database for all application data.
- **Google Gemini API**: Optional integration for AI-powered features (requires `GEMINI_API_KEY`).
- **Tailwind CSS (CDN)**: Utility-first CSS framework for styling.