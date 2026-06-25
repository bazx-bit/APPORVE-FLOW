import fs from 'fs';
import path from 'path';

const DB_FILE = path.resolve('data.json');

export interface ApprovalRequest {
  id: string;
  agentName: string;
  action: string;
  details: Record<string, any>;
  promptLogs?: string[]; // Log of agent's thought history leading to this action
  status: 'pending' | 'approved' | 'rejected';
  signature?: string; // Cryptographic signature verifying approval
  createdAt: string;
  updatedAt: string;
}

export function readDb(): ApprovalRequest[] {
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify([], null, 2));
    return [];
  }
  try {
    const data = fs.readFileSync(DB_FILE, 'utf-8');
    return JSON.parse(data);
  } catch (err) {
    return [];
  }
}

export function writeDb(data: ApprovalRequest[]) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}
