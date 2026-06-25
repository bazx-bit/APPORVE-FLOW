import crypto from 'crypto';

export interface RequestData {
  id: string;
  agentName: string;
  action: string;
  details: Record<string, any>;
  promptLogs?: string[];
  status: 'pending' | 'approved' | 'rejected';
  signature?: string;
  createdAt: string;
  updatedAt: string;
}

export class ApproveFlow {
  private baseUrl: string;
  private token: string;

  constructor(baseUrl = 'http://localhost:3000', token = '') {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.token = token;
  }

  private getHeaders(): HeadersInit {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (this.token) {
      headers['x-approve-flow-token'] = this.token;
    }
    return headers;
  }

  /**
   * Submits an action along with prompt log history to the gateway and returns the request ID.
   */
  async requestApproval(
    agentName: string,
    action: string,
    details: Record<string, any>,
    promptLogs?: string[]
  ): Promise<string> {
    const res = await fetch(`${this.baseUrl}/api/requests`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({ agentName, action, details, promptLogs: promptLogs || [] })
    });
    if (!res.ok) throw new Error(`Approve-Flow request failed: ${res.statusText}`);
    const data = (await res.json()) as { id: string };
    return data.id;
  }

  /**
   * Fetches the complete request details (status, prompt logs, signatures).
   */
  async getRequestData(requestId: string): Promise<RequestData> {
    const res = await fetch(`${this.baseUrl}/api/requests/${requestId}`, {
      headers: this.getHeaders()
    });
    if (!res.ok) throw new Error(`Approve-Flow getRequestData failed: ${res.statusText}`);
    return (await res.json()) as RequestData;
  }

  /**
   * Checks the status of the request (pending, approved, or rejected).
   */
  async getStatus(requestId: string): Promise<'pending' | 'approved' | 'rejected'> {
    const data = await this.getRequestData(requestId);
    return data.status;
  }

  /**
   * Cryptographically verifies if the signature matches the shared secret.
   * Prevents responses spoofing.
   */
  verifySignature(requestId: string, signature: string | undefined, secret: string): boolean {
    if (!signature) return false;
    const expected = crypto
      .createHmac('sha256', secret)
      .update(`${requestId}:approved`)
      .digest('hex');
    
    if (expected.length !== signature.length) return false;
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  }

  /**
   * Blocks execution and polls the gateway until the request is approved (returns true) or rejected (returns false).
   * If verifySecret is provided, it validates the signature cryptographically.
   */
  async waitForApproval(requestId: string, pollInterval = 2000, verifySecret?: string): Promise<boolean> {
    return new Promise((resolve) => {
      const interval = setInterval(async () => {
        try {
          const data = await this.getRequestData(requestId);
          if (data.status === 'approved') {
            if (verifySecret) {
              const isValid = this.verifySignature(requestId, data.signature, verifySecret);
              if (!isValid) {
                console.error(`⚠️ [Security Alert]: Cryptographic signature verification failed for request ${requestId}!`);
                clearInterval(interval);
                resolve(false);
                return;
              }
            }
            clearInterval(interval);
            resolve(true);
          } else if (data.status === 'rejected') {
            clearInterval(interval);
            resolve(false);
          }
        } catch (err) {
          // Silent catch for intermittent network dropouts during polling
        }
      }, pollInterval);
    });
  }
}
