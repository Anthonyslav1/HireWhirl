# Deployment Guide

## 🚀 Quick Deployment

### Prerequisites
- Node.js 18+ installed
- MySQL database
- Domain name (for production)
- SSL certificate (for production)

## Production Deployment

### 1. Environment Setup

Create `.env` file in `server/` directory:

```env
# Production Configuration
NODE_ENV=production
PORT=5055
LOG_LEVEL=info

# Database (Use managed MySQL service recommended)
MYSQL_HOST=your-mysql-host.com
MYSQL_PORT=3306
MYSQL_USER=your_db_user
MYSQL_PASSWORD=your_secure_password
MYSQL_DATABASE=hirewhirl
MYSQL_SSL=true

# Application URLs
APP_URL=https://yourdomain.com
SERVER_URL=https://api.yourdomain.com
CORS_ORIGIN=https://yourdomain.com

# API Keys
OPENAI_API_KEY=sk-your-production-key
OPENAI_MODEL=gpt-4o
TAVILY_API_KEY=your_tavily_key
SERPAPI_API_KEY=your_serpapi_key
TWITTERAPI_IO_API_KEY=your_twitter_key

# Google OAuth
GOOGLE_CLIENT_ID=your_production_client_id
GOOGLE_CLIENT_SECRET=your_production_client_secret
GOOGLE_REDIRECT_URI=https://api.yourdomain.com/auth/google/callback

# Cookie Configuration
COOKIE_DOMAIN=yourdomain.com
```

### 2. Database Setup

```sql
-- Create production database
CREATE DATABASE hirewhirl CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Create user with limited permissions
CREATE USER 'hirewhirl'@'%' IDENTIFIED BY 'your_secure_password';
GRANT SELECT, INSERT, UPDATE, DELETE ON hirewhirl.* TO 'hirewhirl'@'%';
FLUSH PRIVILEGES;
```

### 3. Build the Application

```bash
# Build client
cd client
npm install --production=false
npm run build

# Build server
cd ../server
npm install --production
npm run build
```

### 4. Start Production Server

```bash
cd server
NODE_ENV=production npm start
```

## Deployment Platforms

### Vercel (Recommended for Easy Deploy)

1. **Connect Repository**
   ```bash
   # Install Vercel CLI
   npm i -g vercel
   
   # Login and deploy
   vercel login
   vercel
   ```

2. **Environment Variables**
   - Go to Vercel Dashboard → Project → Settings → Environment Variables
   - Add all variables from `.env.example`

3. **Build Configuration**
   - Framework Preset: Vite
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Install Command: `npm install`

4. **Database**
   - Use PlanetScale, Neon, or any MySQL-compatible service
   - Update `MYSQL_HOST` in environment variables

### AWS (EC2 + RDS)

#### Server Setup (EC2)

```bash
# 1. Launch EC2 instance (Ubuntu 22.04)
# 2. SSH into instance
ssh -i your-key.pem ubuntu@your-instance-ip

# 3. Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# 4. Install PM2 (Process Manager)
sudo npm install -g pm2

# 5. Clone your repository
git clone https://github.com/yourusername/hirewhirl.git
cd hirewhirl/Autoapply

# 6. Install dependencies and build
cd client && npm install && npm run build
cd ../server && npm install && npm run build

# 7. Start with PM2
pm2 start dist/index.js --name hirewhirl-api
pm2 save
pm2 startup

# 8. Setup Nginx reverse proxy
sudo apt install nginx
sudo nano /etc/nginx/sites-available/hirewhirl
```

Nginx Configuration:
```nginx
server {
    listen 80;
    server_name api.yourdomain.com;

    location / {
        proxy_pass http://localhost:5055;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
# Enable site and restart Nginx
sudo ln -s /etc/nginx/sites-available/hirewhirl /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx

# Setup SSL with Let's Encrypt
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d api.yourdomain.com
```

#### Database Setup (RDS)

1. Create MySQL RDS instance
2. Configure security group to allow EC2 access
3. Update `MYSQL_HOST` in `.env`

### Docker Deployment

#### Dockerfile (Server)

```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --production

COPY . .
RUN npm run build

EXPOSE 5055

CMD ["npm", "start"]
```

#### Docker Compose

```yaml
version: '3.8'
services:
  app:
    build: ./server
    ports:
      - "5055:5055"
    environment:
      - NODE_ENV=production
    env_file:
      - ./server/.env
    depends_on:
      - db
    restart: unless-stopped

  db:
    image: mysql:8
    environment:
      MYSQL_ROOT_PASSWORD: rootpassword
      MYSQL_DATABASE: hirewhirl
      MYSQL_USER: hirewhirl
      MYSQL_PASSWORD: password
    volumes:
      - mysql-data:/var/lib/mysql
    restart: unless-stopped

volumes:
  mysql-data:
```

```bash
# Deploy with Docker Compose
docker-compose up -d
```

### DigitalOcean App Platform

1. **Create App**
   - Connect your GitHub repository
   - Select branch

2. **Configure Build**
   - Build Command: `npm run build`
   - Run Command: `npm start`

3. **Environment Variables**
   - Add all from `.env.example`

4. **Database**
   - Create Managed MySQL Database
   - Update connection string

## Post-Deployment

### 1. Health Check

```bash
curl https://api.yourdomain.com/health
# Should return: {"ok":true}
```

### 2. Monitor Logs

```bash
# PM2
pm2 logs hirewhirl-api

# Docker
docker-compose logs -f

# Vercel
vercel logs
```

### 3. Database Migrations

```bash
# Run any pending migrations
npm run migrate
```

### 4. Security Checklist

- [ ] SSL/TLS enabled (HTTPS)
- [ ] Environment variables secured
- [ ] Database encrypted at rest
- [ ] Firewall configured
- [ ] Rate limiting active
- [ ] CORS properly configured
- [ ] Security headers enabled
- [ ] Logs monitored
- [ ] Backups configured

### 5. Performance Optimization

- [ ] CDN configured for static assets
- [ ] Database indexes created
- [ ] Response caching enabled
- [ ] Compression enabled
- [ ] Connection pooling active

### 6. Monitoring Setup

**Recommended Tools:**
- **Uptime**: UptimeRobot, Pingdom
- **Performance**: New Relic, Datadog
- **Errors**: Sentry, Rollbar
- **Logs**: Papertrail, Loggly

## Maintenance

### Regular Tasks

**Daily:**
- Monitor error logs
- Check application health

**Weekly:**
- Review performance metrics
- Check security logs
- Update dependencies

**Monthly:**
- Database backup verification
- Security audit
- Performance optimization

### Backup Strategy

```bash
# MySQL Backup
mysqldump -h $MYSQL_HOST -u $MYSQL_USER -p$MYSQL_PASSWORD $MYSQL_DATABASE > backup_$(date +%Y%m%d).sql

# Automate with cron
0 2 * * * /path/to/backup-script.sh
```

### Scaling

**Horizontal Scaling:**
- Load balancer (AWS ELB, Nginx)
- Multiple server instances
- Session store (Redis)

**Vertical Scaling:**
- Increase EC2/Droplet size
- Upgrade database tier

## Troubleshooting

### Common Issues

**1. Database Connection Failed**
```bash
# Check connection
mysql -h $MYSQL_HOST -u $MYSQL_USER -p

# Verify environment variables
printenv | grep MYSQL
```

**2. High Memory Usage**
```bash
# Check PM2 processes
pm2 monit

# Restart if needed
pm2 restart hirewhirl-api
```

**3. CORS Errors**
- Verify `CORS_ORIGIN` matches frontend URL
- Check HTTPS/HTTP protocol match

**4. Rate Limiting Too Aggressive**
- Adjust limits in `middleware/security.ts`
- Consider IP whitelist for known services

## Rollback Procedure

```bash
# PM2
pm2 stop hirewhirl-api
git checkout <previous-commit>
npm install
npm run build
pm2 restart hirewhirl-api

# Docker
docker-compose down
git checkout <previous-commit>
docker-compose up -d --build
```

## Support

For deployment issues:
- Check logs first
- Review `SECURITY.md` for security issues
- Contact: support@hirewhirl.com

