# 🚀 Deployment Checklist - Render Spark

Quick checklist for deploying SalonMate to Render.

## Prerequisites ✅

- [ ] GitHub account
- [ ] Render account ([Sign up free](https://render.com))
- [ ] Gemini API key ([Get one](https://aistudio.google.com/apikey))

## Deployment Steps 📋

### Option 1: Blueprint (Recommended - 5 minutes)

1. [ ] Push code to GitHub repository
2. [ ] Go to [Render Dashboard](https://dashboard.render.com)
3. [ ] Click "New" → "Blueprint"
4. [ ] Connect your GitHub repository
5. [ ] Render auto-detects `render.yaml`
6. [ ] Add environment variable: `GEMINI_API_KEY`
7. [ ] Click "Apply"
8. [ ] Wait 5-10 minutes for deployment ✅

### Option 2: Manual Setup (10 minutes)

1. [ ] Create PostgreSQL Database
   - [ ] New → PostgreSQL
   - [ ] Name: `salonmate-db`
   - [ ] Click "Create"
   - [ ] Copy internal connection URL

2. [ ] Create Web Service
   - [ ] New → Web Service
   - [ ] Connect repository
   - [ ] Build: `npm install && npm run build`
   - [ ] Start: `npm start`
   - [ ] Add env vars:
     - [ ] `NODE_ENV=production`
     - [ ] `DATABASE_URL=[from step 1]`
     - [ ] `GEMINI_API_KEY=[your key]`
   - [ ] Click "Create Web Service"

## Post-Deployment 🎉

1. [ ] Visit your app URL (provided by Render)
2. [ ] Test health endpoint: `https://your-app.onrender.com/health`
3. [ ] Run health check: `./health-check.sh https://your-app.onrender.com`
4. [ ] Initialize database schema (SQL scripts in `attached_assets/`)
5. [ ] Test login functionality
6. [ ] Configure custom domain (optional)

## Verification ✓

- [ ] Web service status is "Live" (green)
- [ ] Database status is "Available" (green)
- [ ] Health endpoint returns 200 OK
- [ ] Frontend loads successfully
- [ ] API endpoints respond
- [ ] No deployment errors in logs

## Configuration Files 📁

All deployment files are included:
- ✅ `render.yaml` - Render configuration
- ✅ `Dockerfile` - Docker configuration
- ✅ `.env.example` - Environment template
- ✅ `health-check.sh` - Health verification
- ✅ Documentation in `DEPLOYMENT.md`

## Cost 💰

- **Free Tier:** $0/month (spins down after 15 min)
- **Starter:** $7/month (recommended, always on)
- **Database:** Free tier (1GB)

## Need Help? 🆘

- **Quick Start:** See `QUICKSTART.md`
- **Detailed Guide:** See `DEPLOYMENT.md`
- **Technical Info:** See `DEPLOYMENT_SUMMARY.md`
- **Validation:** See `VALIDATION.md`

## Troubleshooting 🔧

**Build Failed?**
- Check Node version (needs 18+)
- Verify dependencies in `package.json`
- Check build logs

**Can't Connect to Database?**
- Use internal connection string
- Verify DATABASE_URL is set
- Check database status

**App Won't Start?**
- Verify `npm start` command
- Check `dist/server/index.js` exists
- Review application logs

---

**Next Step:** Follow `QUICKSTART.md` for deployment! 🚀
