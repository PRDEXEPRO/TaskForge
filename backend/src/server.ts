import http from 'node:http';
import { Server } from 'socket.io';
import { createApp } from './app';
import { loadConfig } from './config/env';
import { createContainer } from './container';
import { SocketGateway } from './infrastructure/realtime/SocketGateway';
import { Database } from './repositories/mysql/Database';
import { seedDemoData } from './seed/DemoDataSeeder';

async function main(): Promise<void> {
  const config = loadConfig();
  const container = createContainer(config);

  if (config.dbDriver === 'mysql') {
    await Database.getInstance().ping(); // bağlantı sorunu varsa hemen ve anlaşılır biçimde dur
  }
  if (config.seedDemo) {
    await seedDemoData(container);
  }

  const httpServer = http.createServer(createApp(container));
  const io = new Server(httpServer, { cors: { origin: config.clientOrigin } });

  const gateway = new SocketGateway(io, container.tokens, container.access);
  gateway.attach();
  container.eventBus.subscribe(gateway);

  httpServer.listen(config.port, () => {
    console.log(`TaskForge API http://localhost:${config.port}/api  (veri kaynağı: ${config.dbDriver})`);
  });

  const shutdown = async () => {
    console.log('Sunucu kapatılıyor...');
    io.close();
    httpServer.close();
    await container.dispose();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((error) => {
  console.error('Sunucu başlatılamadı:', error instanceof Error ? error.message : error);
  process.exit(1);
});
