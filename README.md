<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# SalonMate - Professional Barber Management System

A comprehensive barber shop management application with real-time session tracking, staff management, and client portal.

View your app in AI Studio: https://ai.studio/apps/drive/1K0qZKsNMY6SJHEQgsOXWJUPdqcwcqqQi

## Features

### Core Features
- 🪒 **Real-time Session Management** - Track active barber sessions with live updates
- 👥 **Staff and Store Management** - Manage employees, roles, and multiple store locations
- 💰 **Cash Operations and Tracking** - Daily opening/closing cash with variance tracking
- 📅 **Appointment Scheduling** - Book and manage client appointments
- 📊 **Dashboard and Analytics** - Business insights and performance metrics
- 🌐 **Client Portal** - Customer-facing booking and service information
- ⏱️ **Clock In/Out System** - Employee time tracking with location verification

### Employee Live Tracking
- 📍 **GPS Location Tracking** - Real-time employee location monitoring during work shifts
- 🗺️ **Live Tracking Map** - Visual representation of employee locations with store geofence overlay
- 🔘 **Geofence Monitoring** - Automatic detection when employees are inside or outside the store boundary
- 📊 **Store Summary View** - Overview of all stores with active employee counts and geofence status

### First-to-Arrive Store Opening
- 🚪 **Dynamic Store Opening** - Any authorized employee who arrives first can open the store
- 📍 **Location Verification** - GPS verification required before store open/close operations
- ✅ **Responsibility Acknowledgment** - Digital sign-off for opening cash balance
- 🔐 **Permission-Based Access** - Role-based permissions for store operations (Owner, Manager, or designated staff)

### Geofence Exit Monitoring & Break Prompts
- 🚨 **Automatic Exit Detection** - Monitors when clocked-in employees leave the store geofence
- ⏰ **30-Second Countdown** - Grace period with prompt to take a break or acknowledge departure
- ☕ **Break Integration** - Option to automatically start a break when leaving store area
- 📝 **Anomaly Logging** - Records location deviations with timestamps for management review

### Tracking Anomalies Dashboard
- 📈 **Statistics Summary** - KPI cards showing total anomalies, pending reviews, high severity count, and average distance
- 🔍 **Advanced Filters** - Filter by date range, status, severity level, employee, and anomaly type
- 👤 **Top Offenders Widget** - Quick view of employees with most anomalies (clickable for filtering)
- 📋 **Detailed Anomaly List** - Comprehensive view with location data, timestamps, and employee responses
- ✏️ **Review Actions** - Mark anomalies as reviewed with notes, dismiss false positives
- 📤 **CSV Export** - Export anomaly reports for external analysis
- 🏷️ **Type Filters** - Filter by geofence exit, unauthorized location, extended absence, etc.

### Enhanced Live Tracking Map
- 🔎 **Employee Search** - Search employees by name or employee code
- 🏠 **Quick Geofence Filters** - One-click filters for All/Inside/Outside employees
- 👔 **Role/Designation Filter** - Filter employees by their job role
- 📊 **Sort Options** - Sort by name, distance from store, or last update time
- 🔄 **Auto-Refresh** - Configurable refresh intervals (15s, 30s, 1m)
- 📍 **Visual Map** - Interactive map showing store geofence and employee positions
- ⚠️ **Violation Indicators** - Visual alerts for employees with active violations

### Store Operations History
- 📅 **Historical View** - Complete log of all store opening/closing operations
- 📆 **Date Range Filters** - Filter by custom date range or quick presets (Today, 7 Days, 30 Days, 3 Months)
- 📊 **Statistics Summary** - Total operations, cash flow, variance tracking, average store hours
- 💵 **Cash Tracking** - Opening cash, closing cash, expected balance, and variance per operation
- 📝 **Operation Notes** - View opening and closing notes for each day
- 📤 **CSV Export** - Export operations history for accounting or analysis
- 🔍 **Detail Modal** - Click any operation for complete details including timing, cash, and responsibility status
- 📄 **Pagination** - Navigate through large historical datasets efficiently

## Run Locally

**Prerequisites:**  Node.js (v18 or higher)

1. Install dependencies:
   ```bash
   npm install
   ```

2. Set up environment variables:
   - Create a `.env.local` file
   - Add your `GEMINI_API_KEY`
   - Add your `DATABASE_URL` for PostgreSQL

3. Run the app:
   ```bash
   npm run dev
   ```

4. Access the application:
   - Frontend: http://localhost:5000
   - Backend API: http://localhost:3001

## Deploy to Production

### Quick Deploy with Render

This app is configured for easy deployment to Render using the Spark (Starter) plan:

1. **One-Click Deploy:**
   - Push this repository to GitHub
   - Connect to [Render](https://render.com)
   - Render will automatically detect `render.yaml` and set up services

2. **Configure environment variables:**
   - `GEMINI_API_KEY` - Your Gemini API key
   - `DATABASE_URL` - Automatically provided by Render PostgreSQL

3. **Deploy:**
   - Render automatically builds and deploys on every push

For detailed deployment instructions, see [DEPLOYMENT.md](DEPLOYMENT.md)

## Project Structure

```
├── components/         # React components
├── server/            # Express backend
├── services/          # Service layer
├── utils/             # Utility functions
├── attached_assets/   # Database schemas
├── render.yaml        # Render deployment config
├── Dockerfile         # Docker configuration
└── DEPLOYMENT.md      # Detailed deployment guide
```

## Technology Stack

- **Frontend:** React 19, TypeScript, Vite
- **Backend:** Express.js, Node.js
- **Database:** PostgreSQL
- **AI:** Google Gemini API
- **UI:** Lucide Icons

## Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm start` - Start production server
- `npm run server` - Start backend only

## License

Private - All rights reserved
