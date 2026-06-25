import urllib.request
import json
import time
import hmac
import hashlib

class ApproveFlow:
    """
    ApproveFlow SDK to integrate Human-in-the-Loop gates into Python-based AI Agents.
    Includes support for prompt log history, token authorization, and cryptographic signatures.
    """
    def __init__(self, base_url="http://localhost:3000", token=None):
        self.base_url = base_url.rstrip('/')
        self.token = token

    def get_headers(self) -> dict:
        headers = {'Content-Type': 'application/json'}
        if self.token:
            headers['x-approve-flow-token'] = self.token
        return headers

    def request_approval(self, agent_name: str, action: str, details: dict, prompt_logs: list = None) -> str:
        """
        Submits an action along with optional prompt logs to the gateway and returns the request ID.
        """
        url = f"{self.base_url}/api/requests"
        data = json.dumps({
            "agentName": agent_name,
            "action": action,
            "details": details,
            "promptLogs": prompt_logs or []
        }).encode('utf-8')
        
        req = urllib.request.Request(
            url,
            data=data,
            headers=self.get_headers()
        )
        
        with urllib.request.urlopen(req) as response:
            res = json.loads(response.read().decode())
            return res['id']

    def get_request_data(self, request_id: str) -> dict:
        """
        Fetches the complete request dictionary including status and signature.
        """
        url = f"{self.base_url}/api/requests/{request_id}"
        req = urllib.request.Request(url, headers=self.get_headers())
        with urllib.request.urlopen(req) as response:
            return json.loads(response.read().decode())

    def get_status(self, request_id: str) -> str:
        """
        Checks the status of the request (pending, approved, or rejected).
        """
        return self.get_request_data(request_id).get('status', 'pending')

    def verify_signature(self, request_id: str, signature: str, secret: str) -> bool:
        """
        Cryptographically verifies if the signature was generated using the shared gateway secret.
        Prevents man-in-the-middle spoofing attacks.
        """
        if not signature:
            return False
        
        expected = hmac.new(
            secret.encode('utf-8'),
            f"{request_id}:approved".encode('utf-8'),
            hashlib.sha256
        ).hexdigest()
        
        return hmac.compare_digest(expected, signature)

    def wait_for_approval(self, request_id: str, poll_interval=2, verify_secret: str = None) -> bool:
        """
        Blocks execution and polls the gateway until the request is approved (True) or rejected (False).
        If verify_secret is provided, it cryptographically validates the signature before returning True.
        """
        while True:
            data = self.get_request_data(request_id)
            status = data.get('status')
            
            if status == "approved":
                if verify_secret:
                    sig = data.get('signature')
                    if not self.verify_signature(request_id, sig, verify_secret):
                        print(f"⚠️ [Security Alert]: Cryptographic verification failed for request {request_id}! Signature mismatch.")
                        return False
                return True
            elif status == "rejected":
                return False
            
            time.sleep(poll_interval)
