import sqlite3 from 'sqlite3';
import { Database } from 'sqlite3';
import path from 'path';

const DB_PATH = process.env.DATABASE_URL || path.join(__dirname, '../../database.sqlite');

export class DatabaseManager {
  private db: Database;

  constructor() {
    this.db = new sqlite3.Database(DB_PATH, (err) => {
      if (err) {
        console.error('Error opening database:', err.message);
      } else {
        console.log('Connected to SQLite database');
        this.initializeTables();
      }
    });
  }

  private async initializeTables(): Promise<void> {
    await this.createUserTable();
    await this.createKOLTable();
    await this.createNFTCollectionTable();
    await this.createTaskTable();
    await this.createUserNFTTable();
    await this.createContractTable();
    await this.insertSuperAdmin();
  }

  private createUserTable(): Promise<void> {
    return new Promise((resolve, reject) => {
      const sql = `
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          wallet_address TEXT UNIQUE NOT NULL,
          name TEXT,
          email TEXT,
          role TEXT NOT NULL DEFAULT 'user',
          is_active BOOLEAN DEFAULT true,
          oauth_provider TEXT,
          oauth_id TEXT,
          zklogin_data TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `;
      
      this.db.run(sql, (err) => {
        if (err) {
          console.error('Error creating users table:', err.message);
          reject(err);
        } else {
          console.log('Users table created or already exists');
          resolve();
        }
      });
    });
  }

  private createKOLTable(): Promise<void> {
    return new Promise((resolve, reject) => {
      const sql = `
        CREATE TABLE IF NOT EXISTS kols (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          description TEXT,
          social_links TEXT,
          is_approved BOOLEAN DEFAULT false,
          total_tasks INTEGER DEFAULT 0,
          total_participants INTEGER DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users (id)
        )
      `;
      
      this.db.run(sql, (err) => {
        if (err) {
          console.error('Error creating kols table:', err.message);
          reject(err);
        } else {
          console.log('KOLs table created or already exists');
          resolve();
        }
      });
    });
  }

  private createNFTCollectionTable(): Promise<void> {
    return new Promise((resolve, reject) => {
      const sql = `
        CREATE TABLE IF NOT EXISTS nft_collections (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          kol_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          description TEXT,
          contract_address TEXT,
          image_url TEXT,
          total_supply INTEGER DEFAULT 0,
          minted_count INTEGER DEFAULT 0,
          is_active BOOLEAN DEFAULT true,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (kol_id) REFERENCES kols (id)
        )
      `;
      
      this.db.run(sql, (err) => {
        if (err) {
          console.error('Error creating nft_collections table:', err.message);
          reject(err);
        } else {
          console.log('NFT Collections table created or already exists');
          resolve();
        }
      });
    });
  }

  private createTaskTable(): Promise<void> {
    return new Promise((resolve, reject) => {
      const sql = `
        CREATE TABLE IF NOT EXISTS tasks (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          kol_id INTEGER NOT NULL,
          collection_id INTEGER,
          title TEXT NOT NULL,
          description TEXT,
          task_url TEXT,
          verification_url TEXT,
          reward_type TEXT,
          reward_amount INTEGER DEFAULT 0,
          max_participants INTEGER,
          current_participants INTEGER DEFAULT 0,
          start_date DATETIME,
          end_date DATETIME,
          is_active BOOLEAN DEFAULT true,
          oauth_provider TEXT,
          verification_criteria TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (kol_id) REFERENCES kols (id),
          FOREIGN KEY (collection_id) REFERENCES nft_collections (id)
        )
      `;
      
      this.db.run(sql, (err) => {
        if (err) {
          console.error('Error creating tasks table:', err.message);
          reject(err);
        } else {
          console.log('Tasks table created or already exists');
          resolve();
        }
      });
    });
  }

  private createUserNFTTable(): Promise<void> {
    return new Promise((resolve, reject) => {
      const sql = `
        CREATE TABLE IF NOT EXISTS user_nfts (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          collection_id INTEGER NOT NULL,
          nft_id TEXT,
          nft_type TEXT DEFAULT 'basic',
          metadata TEXT,
          dynamic_fields TEXT,
          is_active BOOLEAN DEFAULT true,
          minted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users (id),
          FOREIGN KEY (collection_id) REFERENCES nft_collections (id)
        )
      `;
      
      this.db.run(sql, (err) => {
        if (err) {
          console.error('Error creating user_nfts table:', err.message);
          reject(err);
        } else {
          console.log('User NFTs table created or already exists');
          resolve();
        }
      });
    });
  }

  private createContractTable(): Promise<void> {
    return new Promise((resolve, reject) => {
      const sql = `
        CREATE TABLE IF NOT EXISTS contracts (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          contract_address TEXT UNIQUE NOT NULL,
          contract_type TEXT NOT NULL,
          network TEXT DEFAULT 'devnet',
          abi TEXT,
          description TEXT,
          is_active BOOLEAN DEFAULT true,
          deployed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `;
      
      this.db.run(sql, (err) => {
        if (err) {
          console.error('Error creating contracts table:', err.message);
          reject(err);
        } else {
          console.log('Contracts table created or already exists');
          resolve();
        }
      });
    });
  }

  private insertSuperAdmin(): Promise<void> {
    return new Promise((resolve, reject) => {
      const superAdminWallet = process.env.SUPER_ADMIN_WALLET || '0xb1088c4d832cb403038286384b26391c29598d85482da756d40687f6699504b7';
      const superAdminName = process.env.SUPER_ADMIN_NAME || 'AIWeb3';
      const superAdminRole = process.env.SUPER_ADMIN_ROLE || '超級管理員';

      const checkSql = `SELECT COUNT(*) as count FROM users WHERE wallet_address = ?`;
      
      this.db.get(checkSql, [superAdminWallet], (err, row: any) => {
        if (err) {
          console.error('Error checking super admin:', err.message);
          reject(err);
          return;
        }

        if (row.count === 0) {
          const insertSql = `
            INSERT INTO users (wallet_address, name, role, is_active)
            VALUES (?, ?, ?, true)
          `;
          
          this.db.run(insertSql, [superAdminWallet, superAdminName, superAdminRole], (err) => {
            if (err) {
              console.error('Error inserting super admin:', err.message);
              reject(err);
            } else {
              console.log('Super admin user created successfully');
              resolve();
            }
          });
        } else {
          console.log('Super admin already exists');
          resolve();
        }
      });
    });
  }

  public getDatabase(): Database {
    return this.db;
  }

  public close(): void {
    this.db.close((err) => {
      if (err) {
        console.error('Error closing database:', err.message);
      } else {
        console.log('Database connection closed');
      }
    });
  }
}

export const dbManager = new DatabaseManager();