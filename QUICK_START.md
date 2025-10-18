# Quick Start Guide - HireWhirl

## 🚀 Get Started in 5 Minutes

### 1. Prerequisites

Install these first:
- [Node.js 18+](https://nodejs.org/)
- [MySQL 8+](https://dev.mysql.com/downloads/)
- [Git](https://git-scm.com/)

### 2. Clone & Install

```bash
# Clone repository
git clone <your-repo-url>
cd HireWhirl/Autoapply

# Install all dependencies (root, client, and server)
npm run install:all
```

### 3. Database Setup

```bash
# Login to MySQL
mysql -u root -p

# Create database and user
CREATE DATABASE hirewhirl;
CREATE USER 'hirewhirl'@'localhost' IDENTIFIED BY 'password';
GRANT ALL PRIVILEGES ON hirewhirl.* TO 'hirewhirl'@'localhost';
FLUSH PRIVILEGES;
exit;
```

### 4. Environment Configuration

```bash
# Create .env file in server directory
cd server
touch .env
# Edit .env and add your API keys
nano .env
```

**Required Environment Variables:**
```bash
# Server Configuration
PORT=5055
CORS_ORIGIN=http://localhost:5173
APP_URL=http://localhost:5173
SERVER_URL=http://localhost:5055

# Database Configuration
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=hirewhirl
MYSQL_PASSWORD=password
MYSQL_DATABASE=hirewhirl
MYSQL_SSL=false

# Required API Keys
OPENAI_API_KEY=your_openai_api_key_here
GOOGLE_CLIENT_ID=your_google_client_id_here
GOOGLE_CLIENT_SECRET=your_google_client_secret_here
GOOGLE_REDIRECT_URI=http://localhost:5055/auth/google/callback

# Optional API Keys
TAVILY_API_KEY=your_tavily_api_key_here
SERPAPI_API_KEY=your_serpapi_api_key_here
TWITTERAPI_IO_API_KEY=your_twitterapi_io_key_here
```

**Get API Keys:**
- `OPENAI_API_KEY` - Get from [OpenAI](https://platform.openai.com/api-keys)
- `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET` - Get from [Google Console](https://console.cloud.google.com/)
- `TAVILY_API_KEY` - For web search
- `SERPAPI_API_KEY` - For LinkedIn search
- `TWITTERAPI_IO_API_KEY` - For Twitter search

### 5. Start Development Servers

**Single Command (Recommended):**
```bash
npm run dev
```

**Or manually in separate terminals:**
```bash
# Terminal 1 - Backend
cd server
npm run dev

# Terminal 2 - Frontend  
cd client
npm run dev
```

### 6. Open Application

Visit: `http://localhost:5173`

---

## 🔑 Getting API Keys

### OpenAI (Required)

1. Go to https://platform.openai.com/api-keys
2. Create account or login
3. Click "Create new secret key"
4. Copy key to `.env` as `OPENAI_API_KEY`

### Google OAuth (Required for Gmail)

1. Go to https://console.cloud.google.com/
2. Create new project or select existing
3. Enable "Gmail API"
4. Go to "Credentials" → "Create Credentials" → "OAuth client ID"
5. Application type: "Web application"
6. Authorized redirect URIs: `http://localhost:5055/auth/google/callback`
7. Copy Client ID and Secret to `.env`

**Important:** Make sure the redirect URI exactly matches `http://localhost:5055/auth/google/callback` in your Google Cloud Console. The server runs on port 5055 by default.

### Tavily (Optional - Web Search)

1. Go to https://tavily.com/
2. Sign up for free tier
3. Copy API key to `.env`

### SerpAPI (Optional - LinkedIn)

1. Go to https://serpapi.com/
2. Sign up for free tier (100 searches/month)
3. Copy API key to `.env`

### TwitterAPI.io (Optional - Twitter)

1. Go to https://twitterapi.io/
2. Sign up for plan
3. Copy API key to `.env`

---

## ✅ Verify Installation

### Check Health

```bash
curl http://localhost:5055/health
# Should return: {"ok":true}
```

### Check Frontend

Open `http://localhost:5173` - should see HireWhirl UI with theme toggle

### Check Database

```bash
mysql -u hirewhirl -p hirewhirl
SHOW TABLES;
# Should see: users, sessions, email_tokens, resumes, job_posts, applications
```

---

## 🎯 First Steps

### 1. Connect Gmail

1. Click "Connect Gmail" button
2. Login with Google account
3. Grant permissions
4. You'll be redirected back

### 2. Upload CV

1. Click "Select file" under CV section
2. Choose your PDF or DOCX resume
3. Click "Upload"
4. Preview will appear

### 3. Search Jobs

1. Enter job search query (e.g., "React developer remote")
2. Select sources (Web, LinkedIn, Twitter)
3. Click "Search Jobs"
4. Results will appear below

### 4. Apply to Job

1. Click "Apply" on a job card
2. Confirm/edit recipient email
3. Select cover letter style
4. Click "Generate Draft"
5. Review cover letter
6. Click "Send Application"

---

## 🔧 Common Issues

### Port Already in Use

```bash
# Find process using port 5055
lsof -i :5055  # Mac/Linux
netstat -ano | findstr :5055  # Windows

# Kill the process or change PORT in .env
```

### Database Connection Failed

```bash
# Check MySQL is running
sudo systemctl status mysql  # Linux
brew services list  # Mac

# Verify credentials in .env match MySQL user
```

### Module Not Found

```bash
# Reinstall dependencies
cd server && rm -rf node_modules && npm install
cd client && rm -rf node_modules && npm install
```

### CORS Errors

- Ensure `CORS_ORIGIN=http://localhost:5173` in `.env`
- Restart server after changing `.env`

### Google OAuth Redirect URI Mismatch

If you get "Error 400: redirect_uri_mismatch":

1. **Check your Google Cloud Console:**
   - Go to https://console.cloud.google.com/
   - Navigate to "APIs & Services" → "Credentials"
   - Click on your OAuth 2.0 Client ID
   - Under "Authorized redirect URIs", ensure you have: `http://localhost:5055/auth/google/callback`

2. **Verify server is running on port 5055:**
   ```bash
   # Check if server is running
   curl http://localhost:5055/health
   # Should return: {"ok":true}
   ```

3. **Check your .env file:**
   - Ensure `GOOGLE_REDIRECT_URI=http://localhost:5055/auth/google/callback`
   - Ensure `SERVER_URL=http://localhost:5055`

---

## 📚 Documentation

- **Full Setup**: `README.md`
- **Security**: `SECURITY.md`
- **Deployment**: `DEPLOYMENT.md`
- **Upgrade Summary**: `UPGRADE_SUMMARY.md`

---

## 🎨 Features Overview

### ✨ UI Features
- Light/Dark mode toggle
- Responsive design
- Smooth animations
- Modern card layouts

### 🤖 AI Features
- CV parsing
- Cover letter generation (4 styles)
- Job requirement extraction
- Intelligent matching

### 🔍 Search Features
- Multi-platform search (Web, LinkedIn, Twitter)
- Advanced Twitter filters
- Real-time results
- Pagination

### 📧 Email Features
- Gmail integration
- Automatic sending
- Attachment support
- Professional templates

---

## 🛟 Need Help?

1. **Check logs**: `server/logs/combined.log`
2. **Review documentation**: All `.md` files
3. **Check environment**: Verify `.env` has all required variables
4. **Database**: Run `SHOW TABLES;` to verify setup

---

## 🚀 Production Deployment

### Vercel Deployment

1. **Connect your repository** to Vercel
2. **Configure build settings**:
   - Framework Preset: `Other`
   - Root Directory: `./`
   - Build Command: `npm run build`
   - Output Directory: `client/dist`
   - Install Command: `npm install && cd server && npm install && cd ../client && npm install`

3. **Set environment variables** in Vercel dashboard:
   - Copy all variables from your `.env` file
   - Add production database credentials
   - Update `GOOGLE_REDIRECT_URI` to your Vercel domain

4. **Deploy**: Vercel will automatically build and deploy

### Other Platforms

1. Read `DEPLOYMENT.md` for full instructions
2. Update `.env` with production values
3. Build both client and server
4. Deploy to your preferred platform (AWS, Railway, etc.)

---

**You're all set! Happy job hunting with HireWhirl! 🎉**

