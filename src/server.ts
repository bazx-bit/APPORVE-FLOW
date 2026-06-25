import fastify from 'fastify';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { readDb, writeDb, ApprovalRequest } from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Shared cryptographic secret key
const GATEWAY_SECRET = process.env.GATEWAY_SECRET || 'dev_approve_flow_gateway_secure_signing_secret_key';

// Gateway token authentication (optional - enabled if environment variable is set)
const GATEWAY_TOKEN = process.env.GATEWAY_TOKEN || '';

const server = fastify({ logger: true });

await server.register(cors, {
  origin: '*',
});

// Serve static React files
server.register(fastifyStatic, {
  root: path.join(__dirname, 'public'),
  prefix: '/',
  wildcard: false,
});

// Authentication Hook for API endpoints
server.addHook('onRequest', async (request, reply) => {
  // If no token is set, let it pass (open mode)
  if (!GATEWAY_TOKEN) return;

  // Only protect API routes, except the auth check route itself
  if (!request.url.startsWith('/api/')) return;
  if (request.url === '/api/auth/check') return;

  const headerToken = request.headers['x-approve-flow-token'] || 
                      (request.headers['authorization'] as string)?.replace('Bearer ', '');

  if (headerToken !== GATEWAY_TOKEN) {
    reply.status(401).send({ error: 'Unauthorized: Invalid or missing gateway token' });
  }
});

// Helper to sign the approval payload cryptographically
function generateSignature(requestId: string, status: string): string {
  return crypto
    .createHmac('sha256', GATEWAY_SECRET)
    .update(`${requestId}:${status}`)
    .digest('hex');
}

// Slack webhook notification trigger
async function notifySlack(req: ApprovalRequest) {
  const webhookUrl = process.env.SLACK_WEBHOOK_URL;
  if (!webhookUrl) {
    server.log.info('Skipping Slack notification: SLACK_WEBHOOK_URL is not set.');
    return;
  }

  const payload = {
    blocks: [
      {
        type: 'header',
        text: {
          type: 'plain_text',
          text: '🚦 Human-in-the-Loop Gateway Alert',
          emoji: true,
        },
      },
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*AI Agent \`${req.agentName}\`* requires manager authorization for a sensitive action.`,
        },
      },
      {
        type: 'section',
        fields: [
          {
            type: 'mrkdwn',
            text: `*Action:*\n${req.action}`,
          },
          {
            type: 'mrkdwn',
            text: `*Request ID:*\n\`${req.id}\``,
          },
        ],
      },
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*Action Parameters:*\n\`\`\`${JSON.stringify(req.details, null, 2)}\`\`\``,
        },
      },
      {
        type: 'actions',
        elements: [
          {
            type: 'button',
            text: {
              type: 'plain_text',
              text: 'Open Control Panel',
              emoji: true,
            },
            url: 'http://localhost:3000',
            style: 'primary',
          },
        ],
      },
    ],
  };

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      server.log.error(`Slack returned HTTP error: ${response.statusText}`);
    } else {
      server.log.info(`Slack notification sent successfully for request ${req.id}`);
    }
  } catch (err) {
    server.log.error(err, 'Failed to send Slack webhook message');
  }
}

// Endpoints
interface CreateRequestInput {
  agentName: string;
  action: string;
  details: Record<string, any>;
  promptLogs?: string[];
}

// Auth check endpoint
server.get('/api/auth/check', async (request, reply) => {
  const token = request.headers['x-approve-flow-token'] || 
                (request.headers['authorization'] as string)?.replace('Bearer ', '');

  return {
    authRequired: !!GATEWAY_TOKEN,
    valid: GATEWAY_TOKEN ? token === GATEWAY_TOKEN : true,
  };
});

server.post<{ Body: CreateRequestInput }>('/api/requests', async (request, reply) => {
  const { agentName, action, details, promptLogs } = request.body;
  if (!agentName || !action || !details) {
    reply.status(400).send({ error: 'Missing agentName, action, or details' });
    return;
  }

  const db = readDb();
  const newRequest: ApprovalRequest = {
    id: Math.random().toString(36).substring(2, 15),
    agentName,
    action,
    details,
    promptLogs: promptLogs || [],
    status: 'pending',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  db.push(newRequest);
  writeDb(db);

  // Trigger non-blocking Slack Webhook
  notifySlack(newRequest).catch((err) => server.log.error(err));

  return newRequest;
});

server.get<{ Params: { id: string } }>('/api/requests/:id', async (request, reply) => {
  const { id } = request.params;
  const db = readDb();
  const found = db.find((r) => r.id === id);
  if (!found) {
    reply.status(404).send({ error: 'Request not found' });
    return;
  }
  return found;
});

server.post<{ Params: { id: string }; Body: { status: 'approved' | 'rejected' } }>(
  '/api/requests/:id/action',
  async (request, reply) => {
    const { id } = request.params;
    const { status } = request.body;

    if (status !== 'approved' && status !== 'rejected') {
      reply.status(400).send({ error: 'Invalid status. Must be approved or rejected' });
      return;
    }

    const db = readDb();
    const index = db.findIndex((r) => r.id === id);
    if (index === -1) {
      reply.status(404).send({ error: 'Request not found' });
      return;
    }

    db[index].status = status;
    db[index].updatedAt = new Date().toISOString();

    // If approved, attach HMAC-SHA256 signature to verify security legitimacy
    if (status === 'approved') {
      db[index].signature = generateSignature(id, 'approved');
    } else {
      db[index].signature = undefined;
    }

    writeDb(db);
    return db[index];
  }
);

server.get('/api/requests', async () => {
  return readDb();
});

// Fallback to React index.html for unknown routes
server.setNotFoundHandler((request, reply) => {
  reply.sendFile('index.html');
});

const start = async () => {
  try {
    await server.listen({ port: 3000, host: '0.0.0.0' });
    console.log('Server is running on port 3000');
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
};

start();
