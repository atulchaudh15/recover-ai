import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { hashPassword } from '../src/services/auth/authService.js';

describe('API Integration', () => {
  let mongo: MongoMemoryServer;
  let app: ReturnType<typeof createApp>;
  let token: string;

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongo.getUri();
    process.env.JWT_SECRET = 'test-secret-key-minimum-32-chars-long';
    await mongoose.connect(mongo.getUri());

    const hash = await hashPassword('testpass123');
    await User.create({
      name: 'Test Admin',
      email: 'test@recoverai.demo',
      passwordHash: hash,
      role: 'admin',
    });

    app = createApp();

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'test@recoverai.demo', password: 'testpass123' });
    token = loginRes.body.data.token;
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongo.stop();
  });

  it('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('POST /api/auth/login validates input', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'invalid' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('GET /api/dashboard/summary requires auth', async () => {
    const res = await request(app).get('/api/dashboard/summary');
    expect(res.status).toBe(401);
  });

  it('GET /api/dashboard/summary works with auth', async () => {
    const res = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('failedRevenue');
  });
});
