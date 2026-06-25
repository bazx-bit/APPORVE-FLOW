from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import Dict, Any
import uuid

app = FastAPI(title="Approve-Flow API", version="1.0.0")

# Local in-memory store for prototype
approval_requests: Dict[str, Dict[str, Any]] = {}

class ApprovalRequest(BaseModel):
    agent_name: str
    action: str
    details: Dict[str, Any]

class ApprovalUpdate(BaseModel):
    status: str  # approved, rejected, pending

@app.post("/requests")
def create_request(req: ApprovalRequest):
    request_id = str(uuid.uuid4())
    approval_requests[request_id] = {
        "id": request_id,
        "agent_name": req.agent_name,
        "action": req.action,
        "details": req.details,
        "status": "pending"
    }
    # TODO: Trigger Slack/Discord Webhook here
    return {"request_id": request_id, "status": "pending"}

@app.get("/requests/{request_id}")
def get_request_status(request_id: str):
    if request_id not in approval_requests:
        raise HTTPException(status_code=404, detail="Request not found")
    return approval_requests[request_id]

@app.post("/requests/{request_id}/update")
def update_request_status(request_id: str, update: ApprovalUpdate):
    if request_id not in approval_requests:
        raise HTTPException(status_code=404, detail="Request not found")
    if update.status not in ["approved", "rejected", "pending"]:
        raise HTTPException(status_code=400, detail="Invalid status")
    
    approval_requests[request_id]["status"] = update.status
    return {"request_id": request_id, "status": update.status}

@app.get("/requests")
def list_requests():
    return list(approval_requests.values())
