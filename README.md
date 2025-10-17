# HireWhirl

**AI-Powered Job Application Automation Platform**

HireWhirl is a modern, intelligent job application platform that leverages AI to streamline your job search process. Search across multiple platforms, generate personalized cover letters, and submit applications—all from one beautiful interface.

## ✨ Features

### 🤖 AI-Powered Applications
- **Smart CV Parsing**: Upload your resume and let AI extract key information
- **Personalized Cover Letters**: Generate tailored cover letters with multiple style options
- **Intelligent Matching**: AI analyzes job requirements against your experience

### 🔍 Multi-Platform Job Search
- **Web Search**: Find opportunities across the internet
- **LinkedIn Integration**: Search LinkedIn job postings
- **Twitter Advanced Search**: Discover hidden opportunities on Twitter with advanced filters
- **Unified Results**: All jobs in one place with consistent formatting

### 📧 Email Integration
- **Gmail Connection**: Send applications directly from your Gmail account
- **Professional Templates**: Well-formatted emails with attachments
- **Application Tracking**: Keep track of all sent applications

### 🎨 Modern UI/UX
- **Light & Dark Mode**: Beautiful themes that adapt to your preference
- **Responsive Design**: Works seamlessly on desktop, tablet, and mobile
- **Smooth Animations**: Polished micro-interactions throughout
- **Accessible**: WCAG AA compliant with keyboard navigation support

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- MySQL database
- OpenAI API key
- Google OAuth credentials (for Gmail integration)
- Optional: Tavily API key, SerpAPI key, TwitterAPI.io key

### Installation

1. **Clone the repository**
   ```bash
   git clone <your-repo-url>
   cd HireWhirl/Autoapply
   ```

2. **Install dependencies**
   ```bash
   # Install client dependencies
   cd client
   npm install

   # Install server dependencies
   cd ../server
   npm install
   ```

3. **Configure environment variables**
   
   Create a `.env` file in the `server` directory:
   ```env
   # Server
   PORT=5055
   CORS_ORIGIN=http://localhost:5173
   
   # MySQL Database
   MYSQL_HOST=localhost
   MYSQL_PORT=3306
   MYSQL_USER=hirewhirl
   MYSQL_PASSWORD=your_password
   MYSQL_DATABASE=hirewhirl
   MYSQL_SSL=false
   
   # Application URLs
   APP_URL=http://localhost:5173
   SERVER_URL=http://localhost:5055
   
   # OpenAI
   OPENAI_API_KEY=your_openai_api_key
   OPENAI_MODEL=gpt-4o
   
   # Search APIs (optional)
   TAVILY_API_KEY=your_tavily_key
   SERPAPI_API_KEY=your_serpapi_key
   TWITTERAPI_IO_API_KEY=your_twitter_api_key
   
   # Google OAuth
   GOOGLE_CLIENT_ID=your_client_id
   GOOGLE_CLIENT_SECRET=your_client_secret
   GOOGLE_REDIRECT_URI=http://localhost:5055/auth/google/callback
   ```

4. **Set up the database**
   
   Create a MySQL database:
   ```sql
   CREATE DATABASE hirewhirl;
   CREATE USER 'hirewhirl'@'localhost' IDENTIFIED BY 'your_password';
   GRANT ALL PRIVILEGES ON hirewhirl.* TO 'hirewhirl'@'localhost';
   FLUSH PRIVILEGES;
   ```
   
   Tables will be created automatically on first run.

5. **Start the development servers**
   
   Terminal 1 (Server):
   ```bash
   cd server
   npm run dev
   ```
   
   Terminal 2 (Client):
   ```bash
   cd client
   npm run dev
   ```

6. **Open your browser**
   
   Navigate to `http://localhost:5173`

## 🏗️ Architecture

### Tech Stack

**Frontend**
- React 18 with TypeScript
- Vite for blazing-fast builds
- Tailwind CSS for styling
- Framer Motion for animations
- Lucide React for icons
- Zustand for state management
- Sonner for toast notifications

**Backend**
- Node.js with Express
- TypeScript
- MySQL for data persistence
- OpenAI for AI-powered features
- Google APIs for Gmail integration
- Tavily/SerpAPI for web search
- TwitterAPI.io for Twitter search

### Project Structure

```
Autoapply/
├── client/                 # React frontend
│   ├── src/
│   │   ├── components/    # Reusable UI components
│   │   ├── hooks/         # Custom React hooks
│   │   ├── lib/           # Utilities and API clients
│   │   ├── pages/         # Page components
│   │   ├── App.tsx        # Root component
│   │   ├── index.css      # Global styles
│   │   └── main.tsx       # Entry point
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   └── vite.config.ts
│
├── server/                # Express backend
│   ├── src/
│   │   ├── middleware/   # Express middleware
│   │   ├── routes/       # API routes
│   │   ├── services/     # Business logic
│   │   ├── app.ts        # Express app setup
│   │   ├── config.ts     # Configuration
│   │   ├── db.ts         # Database setup
│   │   ├── index.ts      # Server entry point
│   │   ├── types.ts      # TypeScript types
│   │   └── utils.ts      # Utility functions
│   ├── api/              # Vercel serverless functions
│   ├── package.json
│   └── tsconfig.json
│
└── vercel.json           # Vercel deployment config
```

## 🎨 Design System

### Colors

**Light Mode**
- Background: `#ffffff`
- Surface: `#f8fafc`
- Border: `#e2e8f0`
- Brand: `#6366f1` (Indigo)
- Accent: `#0ea5e9` (Sky Blue)

**Dark Mode**
- Background: `#0a0a0a` (True Black)
- Surface: `#1a1a1a`
- Border: `#262626`
- Brand: `#818cf8` (Light Indigo)
- Accent: `#38bdf8` (Light Sky Blue)

### Components
- Buttons: Primary, Secondary, Ghost, Danger variants
- Cards: Elevated surfaces with hover effects
- Inputs: Consistent focus states
- Badges: Color-coded status indicators

## 📝 API Endpoints

### Authentication
- `GET /auth/google` - Initiate Google OAuth
- `GET /auth/google/callback` - OAuth callback
- `GET /auth/me` - Get current user
- `POST /auth/logout` - Logout

### CV Management
- `POST /cv/upload` - Upload CV file
- `GET /cv/latest` - Get latest uploaded CV

### Job Search
- `POST /jobs/search` - Search jobs across platforms
- `POST /jobs/twitter/advanced` - Advanced Twitter search
- `GET /jobs/recent` - Get recent searches
- `GET /jobs/:id` - Get specific job details

### Applications
- `POST /apply/preview` - Generate cover letter preview
- `POST /apply` - Submit job application

### User
- `GET /user/me` - Get user profile
- `GET /user/resume` - Get user resume

## 🚀 Deployment

### Vercel (Recommended)

1. **Connect your repository** to Vercel
2. **Set environment variables** in Vercel dashboard
3. **Deploy** - Vercel will automatically build and deploy

The project is configured for Vercel with:
- Serverless functions for the API
- Static site generation for the frontend
- Automatic HTTPS and CDN

### Manual Deployment

**Build the project:**
```bash
# Build client
cd client
npm run build

# Build server
cd ../server
npm run build
```

**Run in production:**
```bash
cd server
npm start
```

## 🔒 Security

- Session-based authentication with secure cookies
- CSRF protection with SameSite cookies
- Helmet.js for security headers
- Input validation and sanitization
- Secure OAuth 2.0 flow
- Environment variable protection

## 🤝 Contributing

We welcome contributions! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

MIT License - see LICENSE file for details

## 🙏 Acknowledgments

- Design inspiration from Coinbase, abs.xyz, and Pudgy Penguins
- Icons by Lucide
- UI components powered by Tailwind CSS
- AI capabilities by OpenAI

## 📧 Support

For support, please open an issue on GitHub or contact the maintainers.

---

**Built with ❤️ for job seekers everywhere**

