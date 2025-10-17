import mysql from 'mysql2/promise';
import { env } from './config';

let db: mysql.Connection;
let pool: mysql.Pool;

export async function initDb() {
  try {
    // Create connection pool for better performance
    pool = mysql.createPool({
      host: env.MYSQL_HOST,
      port: env.MYSQL_PORT,
      user: env.MYSQL_USER,
      password: env.MYSQL_PASSWORD,
      database: env.MYSQL_DATABASE,
      ssl: env.MYSQL_SSL ? { rejectUnauthorized: true } : undefined,
      waitForConnections: true,
      connectionLimit: 10, // Maximum number of connections in pool
      maxIdle: 10, // Max idle connections
      idleTimeout: 60000, // Idle connections timeout in ms
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
    });

    // Get a connection to test and create tables
    db = await pool.getConnection() as any;
    
    console.log('✓ Connected to MySQL database with connection pooling');

    // Create tables with MySQL syntax
    await db.execute(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(255) PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        name VARCHAR(255),
        provider VARCHAR(255),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await db.execute(`
      CREATE TABLE IF NOT EXISTS sessions (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(user_id) REFERENCES users(id)
      )
    `);

    await db.execute(`
      CREATE TABLE IF NOT EXISTS email_tokens (
        user_id VARCHAR(255) PRIMARY KEY,
        provider VARCHAR(255) NOT NULL,
        access_token TEXT NOT NULL,
        refresh_token TEXT,
        expiry_date BIGINT,
        scope TEXT,
        token_type VARCHAR(255),
        FOREIGN KEY(user_id) REFERENCES users(id)
      )
    `);

    await db.execute(`
      CREATE TABLE IF NOT EXISTS resumes (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        original_filename VARCHAR(255),
        mime_type VARCHAR(255),
        path TEXT NOT NULL,
        text_content LONGTEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(user_id) REFERENCES users(id)
      )
    `);

    await db.execute(`
      CREATE TABLE IF NOT EXISTS job_posts (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        source VARCHAR(255) NOT NULL,
        url TEXT,
        title VARCHAR(255),
        company VARCHAR(255),
        location VARCHAR(255),
        contact_email VARCHAR(255),
        raw_text LONGTEXT,
        requirements_json LONGTEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(user_id) REFERENCES users(id),
        INDEX idx_user_created (user_id, created_at),
        INDEX idx_source (source),
        INDEX idx_created_at (created_at)
      )
    `);

    await db.execute(`
      CREATE TABLE IF NOT EXISTS applications (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        job_post_id VARCHAR(255) NOT NULL,
        resume_id VARCHAR(255),
        cover_letter LONGTEXT,
        sent_via VARCHAR(255),
        status VARCHAR(255) DEFAULT 'sent',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(user_id) REFERENCES users(id),
        FOREIGN KEY(job_post_id) REFERENCES job_posts(id),
        FOREIGN KEY(resume_id) REFERENCES resumes(id),
        INDEX idx_user_status (user_id, status),
        INDEX idx_created_at (created_at)
      )
    `);

    // Release the connection back to the pool
    (db as any).release();
    
    console.log('✓ Database tables created/verified with optimized indexes');
  } catch (error) {
    console.error('Database initialization error:', error);
    throw error;
  }
}

export function getDb() {
  if (!pool) throw new Error('DB not initialized');
  return pool;
}

export function getPool() {
  if (!pool) throw new Error('DB not initialized');
  return pool;
}

// Adapter functions to maintain SQLite-like API for minimal changes
export class DbAdapter {
  constructor(private pool: mysql.Pool) {}

  prepare(sql: string) {
    return {
      get: async (params: any[] = []) => {
        const [rows] = await this.pool.execute(sql + ' LIMIT 1', params);
        return Array.isArray(rows) && rows.length > 0 ? rows[0] : undefined;
      },
      all: async (params: any[] = []) => {
        const [rows] = await this.pool.execute(sql, params);
        return rows;
      },
      run: async (params: any[] = []) => {
        const [result] = await this.pool.execute(sql, params);
        return result;
      }
    };
  }
}

export function getDbAdapter() {
  if (!pool) throw new Error('DB not initialized');
  return new DbAdapter(pool);
}
