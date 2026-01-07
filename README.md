<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# SalonMate - Professional Barber Management System

A comprehensive barber shop management application with real-time session tracking, staff management, and client portal.

View your app in AI Studio: https://ai.studio/apps/drive/1K0qZKsNMY6SJHEQgsOXWJUPdqcwcqqQi

## Features

- 🪒 Real-time session management
- 👥 Staff and store management
- 💰 Cash operations and tracking
- 📅 Appointment scheduling
- 📊 Dashboard and analytics
- 🌐 Client portal
- ⏱️ Clock in/out system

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
