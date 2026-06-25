# 🚦 Approve-Flow

[![npm version](https://img.shields.io/npm/v/approve-flow.svg?style=flat-high)](https://www.npmjs.com/package/approve-flow)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Build Status](https://img.shields.io/badge/build-passing-brightgreen.svg)]()
[![Security](https://img.shields.io/badge/security-HMAC--SHA256-blue.svg)]()

A premium, secure **Human-in-the-Loop (HITL) Gateway** for AI Agents (LangGraph, CrewAI, Autogen, LlamaIndex, custom loops). 

`Approve-Flow` provides a beautiful glassmorphic control dashboard, cryptographic safety checks, Slack notifications, and easy-to-use Python/TypeScript SDKs to pause agent workflows for human approval before executing sensitive operations (database changes, payments, notifications, system restarts).

---

## 📽️ Live Demonstration

![Approve-Flow Dashboard and Playground Demo](./demo.webp)

---

## 🌟 Features

*   **🔒 Cryptographic payload signing (HMAC-SHA256):** Prevents man-in-the-middle / spoofing attacks on agent actions.
*   **🧠 Agent Thought Logs:** Real-time visibility into the reasoning steps leading to the requested action.
*   **💬 Slack Integration:** Interactive Block Kit notifications sent automatically to your Slack channels.
*   **🔑 Dashboard Access Control:** Enable secure remote access via `GATEWAY_TOKEN` authentication.
*   **🎮 Interactive Simulator:** Local web playground to test agent workflow triggers directly from the browser.
*   **📦 Zero-Dependency Local DB:** Runs out-of-the-box using atomic JSON storage.

---

## 🏗️ Architecture Flow

```mermaid
sequenceDiagram
    autonumber
    participant Agent as 🤖 AI Agent (SDK)
    participant Gateway as 🚦 Approve-Flow Gateway
    participant Dashboard as 💻 Admin Dashboard
    participant Slack as 💬 Slack Channel

    Agent->>Gateway: POST /api/requests (Parameters + Thought Logs)
    Gateway-->>Slack: Dispatch Block Kit Card Alert
    Gateway-->>Agent: Returns Request ID (Pauses execution loop)
    Dashboard->>Gateway: Polls active pending requests
    Note over Dashboard: Human reviews parameters & thought logs
    Dashboard->>Gateway: POST /api/requests/:id/action (Approve / Reject)
    Note over Gateway: If Approved: Generate cryptographic HMAC-SHA256 signature
    Agent->>Gateway: Polls request status
    Gateway-->>Agent: Returns status + Signature hash
    Note over Agent: Re-generates signature with local secret key and compares
    Note over Agent: If matched, resume task loop!
```

---

## 🚀 Getting Started

### 1. Installation

Install the CLI globally from npm:
```bash
npm install -g approve-flow
```

Or install locally from the source folder:
```bash
npm install -g .
```

### 2. Configuration & Startup

Start the control gateway:
```bash
# Default (Open local mode)
approve-flow

# Production Secure Mode (Enable token auth & Slack webhook)
export GATEWAY_TOKEN="your_secure_dashboard_passcode"
export GATEWAY_SECRET="your_shared_signing_secret"
export SLACK_WEBHOOK_URL="https://hooks.slack.com/services/..."
approve-flow
```
*The dashboard will be running at `http://localhost:3000`.*

---

## 💻 SDK Integrations

### Python Agent Integration

```python
from approve_flow import ApproveFlow

# Initialize with base URL and access token (optional)
gateway = ApproveFlow("http://localhost:3000", token="your_secure_dashboard_passcode")

# 1. Provide agent thoughts
logs = [
    "Thought: User requested schema update.",
    "Thought: Target environment: production.",
    "Thought: Execution lock required."
]

# 2. Register approval request
request_id = gateway.request_approval(
    agent_name="DBAgent",
    action="Execute Migration",
    details={"sql": "ALTER TABLE users ADD column api_key VARCHAR(255);"},
    prompt_logs=logs
)

print(f"Workflow paused. Review ID: {request_id}")

# 3. Wait/poll for approval, cryptographically verifying the server's signature
approved = gateway.wait_for_approval(
    request_id, 
    verify_secret="your_shared_signing_secret"
)

if approved:
    print("Security signature verified. Executing migration!")
else:
    print("Action rejected or signature invalid. Aborting!")
```

### TypeScript Agent Integration

```typescript
import { ApproveFlow } from 'approve-flow-sdk';

const gateway = new ApproveFlow("http://localhost:3000", "your_secure_dashboard_passcode");

async function run() {
  const reqId = await gateway.requestApproval(
    "StripeAgent",
    "Send Refund",
    { amount: "$150.00", user: "bob@gmail.com" },
    ["Thought: Refund request is above standard threshold ($50.00). Redirecting to human supervisor."]
  );

  const approved = await gateway.waitForApproval(reqId, 2000, "your_shared_signing_secret");
  
  if (approved) {
    console.log("Approved! Processing refund transaction...");
  } else {
    console.log("Rejected.");
  }
}
run();
```

---

## 📄 License

MIT License. Copyright (c) 2026 forgexdev.
