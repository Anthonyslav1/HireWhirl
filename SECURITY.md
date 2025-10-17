# Security & Efficiency Documentation

## 🔒 Security Features

### 1. Rate Limiting & Throttling

**Implementation:**
- General API: 100 requests per 15 minutes per IP
- Authentication: 5 login attempts per 15 minutes per IP  
- File Uploads: 10 uploads per hour per IP
- AI Endpoints: 20 requests per hour per IP
- Speed limiting: Gradual slowdown after 50 requests

**Configuration:** `server/src/middleware/security.ts`

### 2. Input Validation & Sanitization

**Features:**
- Express-validator for schema validation
- Automatic null byte removal
- Parameter pollution prevention
- Email normalization
- UUID validation for IDs
- Query length limits (3-500 characters)

**Usage:**
```typescript
router.post('/endpoint', validate([
  validations.query,
  validations.email,
]), asyncHandler(async (req, res) => {
  // Validated and sanitized data
}));
```

### 3. Security Headers

**Helmet.js Configuration:**
- Content Security Policy (CSP)
- Cross-Origin policies
- DNS Prefetch Control
- Frame guard
- Strict Transport Security
- XSS Protection

### 4. Authentication & Session Security

**Features:**
- HTTP-only cookies
- Secure cookies in production
- SameSite protection (Lax)
- Session logging for security events
- Automatic session cleanup on logout

**Cookie Configuration:**
```javascript
{
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  maxAge: 30 days
}
```

### 5. File Upload Security

**Protections:**
- MIME type validation
- File extension whitelist (.pdf, .doc, .docx, .txt)
- File size limits (5MB max)
- Double extension prevention
- Malicious filename detection
- Rate limiting on uploads

### 6. Error Handling

**Features:**
- No sensitive information leaked in production
- Detailed errors in development only
- Centralized error logging
- Stack traces hidden in production
- Custom error status codes

### 7. SQL Injection Protection

**Measures:**
- Parameterized queries only
- MySQL2 prepared statements
- Input sanitization
- No dynamic SQL construction

### 8. Cross-Site Scripting (XSS) Prevention

**Protection:**
- Helmet's XSS filter
- Content Security Policy
- Input sanitization
- Output encoding (JSON responses)

### 9. CSRF Protection

**Implementation:**
- SameSite cookies
- CORS whitelist
- Origin validation
- Credentials requirement

### 10. Logging & Monitoring

**Winston Logger:**
- Request/response logging
- Security event logging
- Error logging with stack traces
- Separate log files (error.log, combined.log)
- Log rotation (5MB max, 5 files)
- IP address tracking

**Logged Events:**
- All HTTP requests
- Authentication events
- Security violations
- Database operations
- Application errors

## ⚡ Performance Optimizations

### 1. Database Optimization

**Connection Pooling:**
- Pool size: 10 connections
- Idle timeout: 60 seconds
- Keep-alive enabled
- Queue management

**Indexing Strategy:**
```sql
-- Users table
PRIMARY KEY (id)
UNIQUE INDEX (email)

-- Job posts table
PRIMARY KEY (id)
INDEX idx_user_created (user_id, created_at)
INDEX idx_source (source)
INDEX idx_created_at (created_at)

-- Applications table  
PRIMARY KEY (id)
INDEX idx_user_status (user_id, status)
INDEX idx_created_at (created_at)
```

### 2. Caching Layer

**In-Memory Cache:**
- TTL-based expiration
- Automatic cleanup every 10 minutes
- User-specific cache keys
- Cache invalidation on data changes

**Cached Endpoints:**
- `/jobs/recent` - 5 minutes
- `/jobs/:id` - 10 minutes
- `/cv/latest` - until new upload

### 3. Response Compression

**Compression Middleware:**
- Gzip/Deflate compression
- Automatic for responses > 1KB
- Reduced bandwidth usage
- Faster response times

### 4. Request Size Limits

**Body Size Limits:**
- JSON: 1MB (reduced from 10MB)
- URL-encoded: 1MB
- File uploads: 5MB (10MB for large files)

### 5. Environment Validation

**Startup Checks:**
- Required variables validation
- URL format validation
- Port number validation
- Database connectivity check

**Benefits:**
- Fail-fast on misconfiguration
- Clear error messages
- Prevents runtime errors

### 6. Frontend Optimization

**Bundle Size:**
- Code splitting by route
- Tree shaking unused code
- Lazy loading components
- Minification in production

**Asset Optimization:**
- Image optimization
- Font subsetting
- CSS purging (Tailwind)
- Compression

## 📊 Monitoring & Observability

### 1. Request Logging

**Logged Information:**
- Method, URL, status code
- Response time
- IP address
- User agent
- Request/response size

### 2. Security Events

**Tracked Events:**
- Login attempts
- Logout events
- Failed authentication
- Rate limit violations
- Invalid tokens

### 3. Performance Metrics

**Monitored:**
- Response times
- Database query performance
- Cache hit/miss rates
- Error rates
- Request volumes

## 🛡️ Security Best Practices

### For Development

1. **Never commit `.env` files**
2. **Use `.env.example` for reference**
3. **Rotate API keys regularly**
4. **Use strong passwords**
5. **Enable 2FA on services**

### For Production

1. **Enable HTTPS (SSL/TLS)**
2. **Use environment variables**
3. **Enable secure cookies**
4. **Set up monitoring/alerting**
5. **Regular security audits**
6. **Keep dependencies updated**
7. **Use WAF (Web Application Firewall)**
8. **Database backups**
9. **Implement disaster recovery**
10. **Security headers validation**

### For API Keys

1. **Minimum required permissions**
2. **Separate keys per environment**
3. **Regular rotation**
4. **Monitor usage**
5. **Revoke unused keys**

## 🚨 Incident Response

### If Security Breach Suspected:

1. **Immediately revoke all API keys**
2. **Reset database passwords**
3. **Check logs for unauthorized access**
4. **Invalidate all user sessions**
5. **Notify affected users**
6. **Document the incident**
7. **Implement additional security measures**
8. **Conduct post-mortem analysis**

## 📝 Security Checklist

- [x] Rate limiting implemented
- [x] Input validation on all endpoints
- [x] SQL injection protection
- [x] XSS prevention
- [x] CSRF protection
- [x] Secure session management
- [x] File upload validation
- [x] Error handling without leaks
- [x] Logging and monitoring
- [x] Environment validation
- [x] Database connection pooling
- [x] Response compression
- [x] Security headers
- [x] CORS configuration
- [x] Request size limits

## 🔄 Regular Maintenance

### Weekly:
- Review error logs
- Check rate limit violations
- Monitor API usage

### Monthly:
- Update dependencies (`npm audit fix`)
- Review security logs
- Performance analysis
- Database optimization

### Quarterly:
- Security audit
- Penetration testing
- API key rotation
- Backup verification

## 📚 Additional Resources

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [OWASP API Security](https://owasp.org/www-project-api-security/)
- [Node.js Security Best Practices](https://nodejs.org/en/docs/guides/security/)
- [Express Security Best Practices](https://expressjs.com/en/advanced/best-practice-security.html)

## 🆘 Support

For security vulnerabilities, please email security@hirewhirl.com (do not create public issues).

