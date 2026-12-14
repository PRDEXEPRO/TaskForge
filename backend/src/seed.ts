import { loadConfig } from './config/env';
import { createContainer } from './container';
import { Database } from './repositories/mysql/Database';
import { seedDemoData } from './seed/DemoDataSeeder';

/** `npm run seed`: yapılandırılmış veritabanına demo verisini yükler. */
async function run(): Promise<void> {
  const config = loadConfig();
  const container = createContainer(config);
  try {
    if (config.dbDriver === 'mysql') await Database.getInstance().ping();
    await seedDemoData(container);
  } finally {
    await container.dispose();
  }
}

run().catch((error) => {
  console.error('Demo verisi yüklenemedi:', error instanceof Error ? error.message : error);
  process.exit(1);
});
