import http from 'node:http';
import { AddressInfo } from 'node:net';
import { Server } from 'socket.io';
import { io as connect, Socket } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SocketEvents, SocketGateway } from '../../src/infrastructure/realtime/SocketGateway';
import { bearer, createTestApp, registerUser, TestApp } from './testApp';

describe('Socket.IO gerçek zamanlı güncellemeler', () => {
  let t: TestApp;
  let server: http.Server;
  let io: Server;
  let url: string;
  const clients: Socket[] = [];

  beforeEach(async () => {
    t = createTestApp();
    server = http.createServer(t.app);
    io = new Server(server);
    const gateway = new SocketGateway(io, t.container.tokens, t.container.access);
    gateway.attach();
    t.container.eventBus.subscribe(gateway);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    url = `http://localhost:${(server.address() as AddressInfo).port}`;
  });

  afterEach(async () => {
    clients.splice(0).forEach((c) => c.disconnect());
    io.close();
    await new Promise((r) => server.close(r));
  });

  const client = (token: string) => {
    const socket = connect(url, { auth: { token }, transports: ['websocket'], forceNew: true });
    clients.push(socket);
    return socket;
  };

  const join = (socket: Socket, projectId: number) =>
    new Promise<{ ok: boolean; error?: string }>((resolve) => socket.emit(SocketEvents.JOIN, projectId, resolve));

  it('geçersiz belirteçle bağlantı reddedilir', async () => {
    const socket = client('gecersiz');
    const error = await new Promise<Error>((resolve) => socket.on('connect_error', resolve));
    expect(error.message).toMatch(/Oturum/);
  });

  it('proje üyesi, başka bir üyenin yaptığı değişikliği anında alır; üye olmayan alamaz', async () => {
    const owner = await registerUser(t, 'Sahip', 'sahip@example.com');
    const member = await registerUser(t, 'Üye', 'uye@example.com');
    const outsider = await registerUser(t, 'Yabancı', 'yabanci@example.com');

    const project = await t.http.post('/api/projects').set(bearer(owner.token)).send({ name: 'Canlı' });
    const projectId = project.body.project.id;
    await t.http.post(`/api/projects/${projectId}/members`).set(bearer(owner.token)).send({ email: 'uye@example.com' });

    const memberSocket = client(member.token);
    const outsiderSocket = client(outsider.token);
    expect(await join(memberSocket, projectId)).toEqual({ ok: true });
    expect((await join(outsiderSocket, projectId)).ok).toBe(false);

    let outsiderReceived = false;
    outsiderSocket.on(SocketEvents.PROJECT_EVENT, () => (outsiderReceived = true));
    const received = new Promise<{ type: string; actor: { name: string }; message: string }>((resolve) =>
      memberSocket.on(SocketEvents.PROJECT_EVENT, resolve),
    );

    await t.http
      .post(`/api/projects/${projectId}/tasks`)
      .set(bearer(owner.token))
      .send({ title: 'Canlı görev', durationHours: 2 });

    const event = await received;
    expect(event.type).toBe('task.created');
    expect(event.actor.name).toBe('Sahip');
    expect(event.message).toContain('Canlı görev');
    expect(outsiderReceived).toBe(false);
  });
});
