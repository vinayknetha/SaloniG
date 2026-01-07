# Quick Start Guide - Deploy to Render

## 🚀 Deploy in 5 Minutes

### Step 1: Prerequisites
- [ ] GitHub account
- [ ] Render account (free at [render.com](https://render.com))
- [ ] Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey)

### Step 2: Fork or Push Repository
Push this code to your GitHub repository.

### Step 3: Deploy to Render

#### Option A: Blueprint (Recommended - Automated)
1. Go to [Render Dashboard](https://dashboard.render.com)
2. Click **"New"** → **"Blueprint"**
3. Connect your GitHub repository
4. Render will detect `render.yaml` automatically
5. Add environment variables when prompted:
   - `GEMINI_API_KEY`: [Your API key]
   - `DATABASE_URL`: [Auto-filled by Render]
6. Click **"Apply"**
7. Wait 5-10 minutes for deployment ✅

#### Option B: Manual Setup
1. **Create PostgreSQL Database:**
   - New → PostgreSQL
   - Name: `salonmate-db`
   - Plan: Starter (Free)
   - Click "Create"

2. **Create Web Service:**
   - New → Web Service
   - Connect repository
   - Build Command: `npm install && npm run build`
   - Start Command: `npm start`
   - Add environment variables:
     - `NODE_ENV=production`
     - `DATABASE_URL=[from step 1]`
     - `GEMINI_API_KEY=[your key]`
   - Click "Create"

### Step 4: Initialize Database
After deployment, run the SQL scripts from `attached_assets/` folder in your PostgreSQL database to create tables.

### Step 5: Access Your App
- Your app will be at: `https://[your-app-name].onrender.com`
- Check health: `https://[your-app-name].onrender.com/api/stores`

## 🎯 That's It!

Your SalonMate app is now live on Render!

### Next Steps:
- [ ] Set up database schema (from attached_assets)
- [ ] Configure custom domain (optional)
- [ ] Set up monitoring alerts
- [ ] Enable auto-deploy on git push

## 💡 Tips

- **Free Tier:** Spins down after 15 min of inactivity
- **Starter Plan:** $7/month, always on, better performance
- **Database:** Free tier includes 1GB storage
- **Auto-deploy:** Enabled by default, deploys on every push

## 🆘 Need Help?

Check the full guide: [DEPLOYMENT.md](DEPLOYMENT.md)
