import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

interface DemoDb {
  requests: unknown[];
  keys: unknown[];
  limits: {
    dailyAssignmentLimit: number;
    dailyPageLimit: number;
    updatedAt: string;
  };
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

function createDefaultDb(): DemoDb {
  const now = new Date().toISOString();
  return {
    requests: [],
    keys: [
      {
        key: 'EPE-ENTRY-1001',
        planCode: 'ENTRY_100',
        status: 'ACTIVE',
        dailyPageQuota: 6,
        dailyAssignmentQuota: 3,
        boundName: '',
        boundMobile: '',
        boundDeviceUid: '',
        createdAt: now,
      },
      {
        key: 'EP99-DEMO-30DY',
        planCode: 'SUB_99',
        status: 'ACTIVE',
        dailyPageQuota: 12,
        dailyAssignmentQuota: 6,
        boundName: '',
        boundMobile: '',
        boundDeviceUid: '',
        createdAt: now,
        expiresAt: addDaysIso(30),
      },
      {
        key: 'EP199-DEMO-30D',
        planCode: 'SUB_199',
        status: 'ACTIVE',
        dailyPageQuota: 25,
        dailyAssignmentQuota: 12,
        boundName: '',
        boundMobile: '',
        boundDeviceUid: '',
        createdAt: now,
        expiresAt: addDaysIso(30),
      },
      {
        key: 'EP999-DEMO-PRO',
        planCode: 'SUB_999',
        status: 'ACTIVE',
        dailyPageQuota: 999,
        dailyAssignmentQuota: 999,
        boundName: '',
        boundMobile: '',
        boundDeviceUid: '',
        createdAt: now,
        expiresAt: addDaysIso(30),
      },
    ],
    limits: {
      dailyAssignmentLimit: 3,
      dailyPageLimit: 6,
      updatedAt: now,
    },
  };
}

function readDb(dbFile: string): DemoDb {
  try {
    if (fs.existsSync(dbFile)) {
      const parsed = JSON.parse(fs.readFileSync(dbFile, 'utf-8')) as Partial<DemoDb>;
      if (parsed && Array.isArray(parsed.requests) && Array.isArray(parsed.keys) && parsed.limits) {
        return parsed as DemoDb;
      }
    }
  } catch {
    // Recreate cleanly on corrupt JSON
  }
  const fresh = createDefaultDb();
  writeDb(dbFile, fresh);
  return fresh;
}

function writeDb(dbFile: string, db: DemoDb): void {
  fs.mkdirSync(path.dirname(dbFile), { recursive: true });
  fs.writeFileSync(dbFile, JSON.stringify(db, null, 2), 'utf-8');
}

export function edupandaDemoBridgePlugin(dbFile: string): Plugin {
  return {
    name: 'edupanda-demo-bridge',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__edupanda_bridge', (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

        if (req.method === 'OPTIONS') {
          res.statusCode = 204;
          res.end();
          return;
        }

        const url = new URL(req.url || '/', 'http://localhost');
        const section = url.pathname.replace(/^\//, '');

        if (req.method === 'GET') {
          const db = readDb(dbFile);
          if (section === 'requests') res.end(JSON.stringify(db.requests));
          else if (section === 'keys') res.end(JSON.stringify(db.keys));
          else if (section === 'limits') res.end(JSON.stringify(db.limits));
          else res.end(JSON.stringify(db));
          return;
        }

        if (req.method === 'PUT') {
          let body = '';
          req.on('data', (chunk) => {
            body += String(chunk);
          });
          req.on('end', () => {
            try {
              const payload = JSON.parse(body || 'null');
              const db = readDb(dbFile);
              if (section === 'requests' && Array.isArray(payload)) {
                db.requests = payload;
                writeDb(dbFile, db);
                res.end(JSON.stringify({ ok: true }));
              } else if (section === 'keys' && Array.isArray(payload)) {
                db.keys = payload;
                writeDb(dbFile, db);
                res.end(JSON.stringify({ ok: true }));
              } else if (section === 'limits' && payload && typeof payload === 'object') {
                db.limits = payload;
                writeDb(dbFile, db);
                res.end(JSON.stringify({ ok: true }));
              } else {
                res.statusCode = 400;
                res.end(JSON.stringify({ ok: false, error: 'Invalid bridge payload' }));
              }
            } catch {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: 'Malformed JSON' }));
            }
          });
          return;
        }

        res.statusCode = 405;
        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
      });
    },
  };
}
