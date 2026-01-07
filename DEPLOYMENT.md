# Deployment Guide for Render

This guide explains how to deploy the SalonMate application to Render using their Spark (Starter) plan.

## Prerequisites

- A [Render](https://render.com) account
- Access to the GitHub repository
- Gemini API key
- PostgreSQL database (can be created on Render)

## Deployment Methods

### Method 1: Using render.yaml (Infrastructure as Code)

The repository includes a `render.yaml` file that automatically configures your services on Render.

1. **Connect your repository to Render:**
   - Go to [Render Dashboard](https://dashboard.render.com/)
   - Click "New" → "Blueprint"
   - Connect your GitHub account if not already connected
   - Select this repository (`vinayknetha/SaloniG`)
   - Render will automatically detect the `render.yaml` file

2. **Configure environment variables:**
   - `DATABASE_URL` - Will be automatically provided by the PostgreSQL service
   - `GEMINI_API_KEY` - Add your Gemini API key in the Render dashboard
   - `NODE_ENV` - Already set to `production` in render.yaml

3. **Deploy:**
   - Click "Apply" to create the services
   - Render will automatically build and deploy your application

### Method 2: Manual Setup

If you prefer to set up services manually:

#### Step 1: Create PostgreSQL Database

1. In Render Dashboard, click "New" → "PostgreSQL"
2. Configure:
   - Name: `salonmate-db`
   - Database: `salonmate`
   - User: `salonmate_user`
   - Plan: Starter (free)
3. Click "Create Database"
4. Copy the "Internal Database URL" (will be used in Step 2)

#### Step 2: Create Web Service

1. In Render Dashboard, click "New" → "Web Service"
2. Connect to your GitHub repository
3. Configure:
   - **Name:** `salonmate-app`
   - **Region:** Oregon (or closest to you)
   - **Branch:** `main` (or your default branch)
   - **Runtime:** Node
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
   - **Plan:** Starter ($7/month) or Free

4. Add Environment Variables:
   - `NODE_ENV` = `production`
   - `DATABASE_URL` = [paste the Internal Database URL from Step 1]
   - `GEMINI_API_KEY` = [your Gemini API key]

5. Click "Create Web Service"

#### Step 3: Initialize Database Schema

After deployment, you need to set up the database schema:

1. Connect to your PostgreSQL database using the connection URL
2. Run the SQL scripts from the `attached_assets` folder in order:
   - Create tables for business entities, stores, staff, sessions, etc.
   - Create the audit trigger functions

You can use Render's built-in database shell or connect using a PostgreSQL client.

### Method 3: Using Docker (Optional)

The repository includes a `Dockerfile` for containerized deployment:

1. In Render Dashboard, click "New" → "Web Service"
2. Select your repository
3. Choose "Docker" as the environment
4. Render will automatically detect and use the Dockerfile
5. Configure environment variables as described above

## Post-Deployment

### Verify Deployment

1. Visit your application URL (provided by Render, e.g., `https://salonmate-app.onrender.com`)
2. Check the health endpoint: `https://your-app.onrender.com/api/stores`
3. Test the login functionality

### Database Migration

If you have an existing database, you'll need to migrate data:

1. Export data from your current database
2. Import into the Render PostgreSQL database
3. Verify data integrity

### Configure Auto-Deploy

With the `render.yaml` approach, auto-deploy is enabled by default. Every push to your main branch will trigger a new deployment.

For manual setup:
1. Go to your web service settings
2. Enable "Auto-Deploy" from the Settings tab
3. Choose "Yes" for auto-deploy on push to main branch

## Configuration Files

- **render.yaml** - Render Blueprint configuration (Infrastructure as Code)
- **Dockerfile** - Docker container configuration
- **.dockerignore** - Files to exclude from Docker builds
- **package.json** - Contains build and start scripts

## Troubleshooting

### Build Failures

- Check the build logs in Render dashboard
- Ensure all dependencies are in `package.json`
- Verify Node version compatibility (uses Node 20)

### Runtime Errors

- Check environment variables are set correctly
- Verify DATABASE_URL connection string
- Check application logs in Render dashboard

### Database Connection Issues

- Ensure DATABASE_URL is using the internal connection string
- Verify the database is running
- Check firewall/security group settings

## Scaling

To upgrade your plan:
1. Go to service settings in Render dashboard
2. Under "Plan", select a higher tier
3. Confirm the change

## Monitoring

Render provides:
- Real-time logs
- Metrics dashboard
- Health checks
- Automatic restarts on failure

Access these from your service dashboard.

## Cost Considerations

- **Starter Plan:** $7/month per service
- **Free Tier:** Available with limitations (spins down after inactivity)
- **PostgreSQL Starter:** Free tier available (1GB storage)

## Support

For issues with:
- Deployment: Check [Render Documentation](https://render.com/docs)
- Application: Create an issue in the GitHub repository
- Render Platform: Contact [Render Support](https://render.com/support)

## Additional Resources

- [Render Documentation](https://render.com/docs)
- [Blueprint Specification](https://render.com/docs/blueprint-spec)
- [Environment Variables](https://render.com/docs/environment-variables)
- [Deploy Hooks](https://render.com/docs/deploy-hooks)
