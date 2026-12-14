import mysql, { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';

export interface DatabaseConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
}

/**
 * Singleton (Tekil Nesne) deseni.
 * Uygulama boyunca tek bir MySQL bağlantı havuzu bulunmalıdır; her depo
 * kendi havuzunu açsaydı bağlantı sayısı kontrolsüz artardı.
 * Yapıcı `private` olduğundan örnek yalnızca `getInstance` ile alınır.
 */
export class Database {
  private static instance: Database | null = null;
  private readonly pool: Pool;

  private constructor(private readonly config: DatabaseConfig) {
    this.pool = mysql.createPool({
      ...config,
      waitForConnections: true,
      connectionLimit: 10,
      decimalNumbers: true, // DECIMAL kolonları number olarak gelsin
      timezone: 'Z',
      charset: 'utf8mb4',
    });
  }

  static getInstance(config?: DatabaseConfig): Database {
    if (!Database.instance) {
      if (!config) {
        throw new Error('Database ilk kez oluşturulurken yapılandırma verilmelidir.');
      }
      Database.instance = new Database(config);
    }
    return Database.instance;
  }

  /** SELECT sorguları. Parametreler `?` yer tutucularıyla kaçışlanır (SQL enjeksiyonuna karşı). */
  async query<T extends RowDataPacket>(sql: string, params: unknown[] = []): Promise<T[]> {
    const [rows] = await this.pool.query<T[]>(sql, params);
    return rows;
  }

  /** INSERT / UPDATE / DELETE komutları. */
  async execute(sql: string, params: unknown[] = []): Promise<ResultSetHeader> {
    const [result] = await this.pool.query<ResultSetHeader>(sql, params);
    return result;
  }

  /** Bağlantıyı dener; başarısızsa kullanıcıya ne yapacağını söyleyen bir hata fırlatır. */
  async ping(): Promise<void> {
    try {
      await this.pool.query('SELECT 1');
    } catch (error) {
      const { host, port, database } = this.config;
      const reason = (error as NodeJS.ErrnoException).code ?? (error as Error).message;
      throw new Error(
        `MySQL'e bağlanılamadı (${host}:${port}/${database}, ${reason}). ` +
          `'npm run db:up' ile veritabanını başlatın ya da MySQL'siz demo için 'npm run dev:memory' kullanın.`,
      );
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
    Database.instance = null;
  }
}
