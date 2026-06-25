import { ApproveFlow } from '../sdk/ts/index.js';

const GATEWAY_SECRET = 'dev_approve_flow_gateway_secure_signing_secret_key';

async function main() {
  console.log("\n============================================================");
  console.log("🚀 [Real Agent System]: Initializing server restart task...");
  console.log("============================================================\n");

  const gateway = new ApproveFlow("http://localhost:3000");

  const promptLogs = [
    "Thought: Server monitoring metrics triggered alert: CPU load > 95% on prod-web-01.",
    "Thought: Attempting to optimize garbage collection... GC optimized, CPU still at 98%.",
    "Thought: Checked memory leaks... Normal.",
    "Thought: Analyzing running processes: Node instance has bloated thread loop.",
    "Thought: Resolution required: Server process restart.",
    "Thought: CRITICAL: prod-web-01 is a customer-facing node. Human authorization required."
  ];

  console.log("🤖 [AI Agent]: Preparing server restart command.");
  const requestId = await gateway.requestApproval(
    "OpsAgent",
    "Server Restart",
    {
      server: "prod-web-01",
      reason: "High CPU usage",
      cpu_load: "98%"
    },
    promptLogs
  );

  console.log(`⏳ [AI Agent]: Paused. Action submitted to gateway.`);
  console.log(`👉 Go to http://localhost:3000 to review request ID: ${requestId}`);
  console.log("Waiting for manager confirmation...");

  // Block and poll, passing secret to verify signature authenticity
  const approved = await gateway.waitForApproval(requestId, 2000, GATEWAY_SECRET);

  if (approved) {
    console.log("\n🔒 [Security Verification]: Cryptographic signature MATCHED & VERIFIED!");
    console.log("✅ [AI Agent]: Restarting prod-web-01...");
    console.log("🎉 [AI Agent]: Server restarted successfully!");
  } else {
    console.log("\n❌ [AI Agent]: REJECTION or cryptographic validation failed. Terminating restart task.");
  }
}

main().catch(console.error);
