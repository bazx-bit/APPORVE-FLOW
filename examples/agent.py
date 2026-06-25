import sys
import os

# Add SDK path to sys.path so we can import the local SDK module directly
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '../sdk/python')))

from approve_flow import ApproveFlow

# Shared gateway secret key for verification
GATEWAY_SECRET = "dev_approve_flow_gateway_secure_signing_secret_key"

def main():
    print("\n" + "="*60)
    print("LOG: [Real Agent System]: Initializing production database migration...")
    print("="*60 + "\n")
    
    # 1. Connect to gateway
    gateway = ApproveFlow("http://localhost:3000")
    
    # 2. Define agent thought/prompt logs leading to this action
    prompt_logs = [
      "Thought: User requested to add API token field to the database.",
      "Thought: Checking active database connections... Active.",
      "Thought: Validating SQL script format... ALTER TABLE users ADD COLUMN api_token VARCHAR(255); - Valid.",
      "Thought: Safety analysis: adding nullable varchar column is safe, no tables locked.",
      "Thought: CRITICAL: Database is tagged 'production'. Human authorization required."
    ]
    
    # 3. Trigger approval request
    print("AGENT: Preparing SQL execution.")
    request_id = gateway.request_approval(
        agent_name="DatabaseBot",
        action="DB Migration (Production)",
        details={
            "database": "postgres_main",
            "schema_change": "ALTER TABLE users ADD COLUMN api_token VARCHAR(255);",
            "safety_check": "Passed (0 table locks)"
        },
        prompt_logs=prompt_logs
    )
    
    print(f"PAUSED: Action submitted to gateway.")
    print(f"LINK: Go to http://localhost:3000 to review request ID: {request_id}")
    print("Waiting for manager confirmation...")
    
    # 4. Wait for approval, passing the secret key to verify authenticity
    approved = gateway.wait_for_approval(request_id, poll_interval=2, verify_secret=GATEWAY_SECRET)
    
    if approved:
        print("\nSECURE: Cryptographic signature MATCHED & VERIFIED!")
        print("AGENT: Executing database migration...")
        print("SUCCESS: Migration applied successfully!")
    else:
        print("\nFAIL: Rejection or cryptographic validation failed. Rolling back changes.")

if __name__ == "__main__":
    main()
