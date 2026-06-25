import urllib.request
import json
import time

GATEWAY_URL = "http://localhost:3000/api/requests"

def create_approval_request(agent_name, action, details):
    data = json.dumps({
        "agentName": agent_name,
        "action": action,
        "details": details
    }).encode('utf-8')
    
    req = urllib.request.Request(
        GATEWAY_URL,
        data=data,
        headers={'Content-Type': 'application/json'}
    )
    
    try:
        with urllib.request.urlopen(req) as response:
            res = json.loads(response.read().decode())
            return res['id']
    except Exception as e:
        print(f"Error connecting to Approve-Flow: {e}")
        return None

def check_status(request_id):
    req = urllib.request.Request(f"{GATEWAY_URL}/{request_id}")
    try:
        with urllib.request.urlopen(req) as response:
            res = json.loads(response.read().decode())
            return res['status']
    except Exception as e:
        print(f"Error checking status: {e}")
        return None

def run_agent_workflow():
    print("\n" + "="*50)
    print("🤖 [AI Agent]: Initializing invoice processing workflow...")
    time.sleep(1)
    
    print("🤖 [AI Agent]: Invoice matching complete. Preparing payout details.")
    time.sleep(1)
    
    amount = "$500.00"
    recipient = "ACME Corp (Vendor)"
    
    print(f"🤖 [AI Agent]: ⚠️ Sensitive action: Wire Transfer of {amount} to {recipient}.")
    print("🤖 [AI Agent]: Sending approval request to Approve-Flow gateway...")
    
    request_id = create_approval_request(
        agent_name="FinanceAgent",
        action="Wire Transfer",
        details={
            "recipient": recipient,
            "amount": amount,
            "bank_account": "XXXX-XXXX-1234",
            "invoice_id": "INV-2026-09"
        }
    )
    
    if not request_id:
        print("🤖 [AI Agent]: ❌ Gateway connection failed. Aborting workflow for safety.")
        return
        
    print(f"🤖 [AI Agent]: ⏳ Request registered. ID: {request_id}")
    print("\n" + "="*50)
    print("💡 [Instruction]:")
    print(f"1. Open http://localhost:3000 in your browser.")
    print(f"2. Select the new request (ID: {request_id}) from the list.")
    print("3. Click [Approve] or [Reject] to simulate manager action.")
    print("="*50 + "\n")
    
    print("🤖 [AI Agent]: Waiting for manager decision", end="")
    
    # Polling loop
    while True:
        status = check_status(request_id)
        if status == "approved":
            print("\n\n🤖 [AI Agent]: ✅ Approval RECEIVED from human manager!")
            print("🤖 [AI Agent]: 🚀 Executing transfer... Transfer Completed successfully!")
            break
        elif status == "rejected":
            print("\n\n🤖 [AI Agent]: ❌ Request REJECTED by human manager.")
            print("🤖 [AI Agent]: 🛑 Aborting payout workflow safely.")
            break
        else:
            print(".", end="", flush=True)
            time.sleep(2)

if __name__ == "__main__":
    run_agent_workflow()
