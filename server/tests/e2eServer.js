const path = require('path');
const http = require('http');
const express = require('express');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'e2e-playwright-qa-secret-at-least-32-bytes';
process.env.FRONTEND_URL = 'http://127.0.0.1:5199';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/travelguide_e2e_qa';

const createApp = require('../src/app');
const { seedDatabase } = require('../src/seedData');
const { User } = require('../src/models');
const aiService = require('../src/services/aiService');

const PORT = Number(process.env.E2E_PORT) || 5199;
const CLIENT_DIST = path.join(__dirname, '../../client/dist');

async function startE2EServer() {
  await mongoose.connect(process.env.MONGO_URI);
  await mongoose.connection.dropDatabase();
  await seedDatabase({ disconnect: false });

  await User.create({
    name: 'E2E Admin',
    email: 'e2e.admin@example.com',
    password: await bcrypt.hash('AdminPass123', 10),
    role: 'admin',
  });

  aiService.setOpenAIClientForTest({
    chat: {
      completions: {
        create: async ({ messages = [] } = {}) => {
          const joined = messages.map((m) => String(m.content || '')).join(' ');
          const isChat = joined.includes('conversational travel assistant') || joined.includes('Maharashtra');
          const content = isChat
            ? 'Consider visiting Ajanta Caves or Ellora Caves in Maharashtra based on our catalog.'
            : JSON.stringify({
                title: 'E2E Rajasthan Heritage Journey',
                summary: 'Curated Jaipur heritage route for E2E verification.',
                dayPlans: [
                  {
                    day: 1,
                    title: 'Pink City Forts',
                    theme: 'Heritage',
                    places: [
                      { placeName: 'Amber Fort', timeSlot: 'morning', time: '09:00 AM', duration: '2.5 hours', entryFee: 100 },
                      { placeName: 'Hawa Mahal', timeSlot: 'afternoon', time: '02:00 PM', duration: '1.5 hours', entryFee: 50 },
                    ],
                  },
                ],
                highlights: ['Amber Fort Courtyard', 'Hawa Mahal Facade'],
                bestTimeToVisit: 'October to March',
              });

          return {
            choices: [{ message: { content } }],
            usage: { prompt_tokens: 90, completion_tokens: 140, total_tokens: 230 },
          };
        },
      },
    },
  });

  const apiApp = createApp();
  const wrapper = express();

  // Route /api, /health, and /uploads to Express without stripping prefixes; serve client/dist for SPA routes
  wrapper.use((req, res, next) => {
    if (req.path.startsWith('/api') || req.path === '/health' || req.path.startsWith('/uploads')) {
      return apiApp(req, res, next);
    }
    return next();
  });
  wrapper.use(express.static(CLIENT_DIST));
  wrapper.get('*', (_, res) => {
    res.sendFile(path.join(CLIENT_DIST, 'index.html'));
  });

  const server = http.createServer(wrapper);
  await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
  console.log(`E2E QA server ready on http://127.0.0.1:${PORT}`);

  async function shutdown() {
    aiService.setOpenAIClientForTest(null);
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    await mongoose.connection.dropDatabase().catch(() => {});
    await mongoose.disconnect().catch(() => {});
    process.exit(0);
  }

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startE2EServer().catch((err) => {
  console.error('E2E server startup failed:', err);
  process.exit(1);
});
