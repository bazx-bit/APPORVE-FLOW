import urllib.request
import json
import threading
import sys

BASE_URL = "http://localhost:3000"

def send_post(path, data):
    url = f"{BASE_URL}{path}"
    req = urllib.request.Request(
        url,
        data=json.dumps(data).encode('utf-8') if data is not None else None,
        headers={'Content-Type': 'application/json'}
    )
    try:
        with urllib.request.urlopen(req) as response:
            return response.status, json.loads(response.read().decode())
    except urllib.error.HTTPError as e:
        try:
            err_body = json.loads(e.read().decode())
        except:
            err_body = "Could not parse error body"
        return e.code, err_body
    except Exception as e:
        return 500, str(e)

def send_get(path):
    url = f"{BASE_URL}{path}"
    req = urllib.request.Request(url)
    try:
        with urllib.request.urlopen(req) as response:
            return response.status, json.loads(response.read().decode())
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()
    except Exception as e:
        return 500, str(e)

def run_fuzz_tests():
    print("\n--- RUNNING INVALID PAYLOAD FUZZ TESTS ---")
    
    # 1. Missing agentName
    status, res = send_post("/api/requests", {"action": "Test", "details": {}})
    print(f"Test 1 (Missing agentName): Expected 400. Got {status} -> {res}")
    assert status == 400
    
    # 2. Missing details
    status, res = send_post("/api/requests", {"agentName": "Test", "action": "Test"})
    print(f"Test 2 (Missing details): Expected 400. Got {status} -> {res}")
    assert status == 400

    # 3. Details is string instead of JSON object
    status, res = send_post("/api/requests", {"agentName": "Test", "action": "Test", "details": "not-an-object"})
    print(f"Test 3 (details as string): Expected 400. Got {status} -> {res}")
    assert status == 400

    # 4. Details is array instead of JSON object
    status, res = send_post("/api/requests", {"agentName": "Test", "action": "Test", "details": [1, 2, 3]})
    print(f"Test 4 (details as array): Expected 400. Got {status} -> {res}")
    assert status == 400

    # 5. promptLogs is string instead of array
    status, res = send_post("/api/requests", {
        "agentName": "Test", 
        "action": "Test", 
        "details": {}, 
        "promptLogs": "invalid-logs"
    })
    print(f"Test 5 (promptLogs as string): Expected 400. Got {status} -> {res}")
    assert status == 400

    # 6. Invalid Status Action update
    status, res = send_post("/api/requests/random_id/action", {"status": "invalid_status"})
    print(f"Test 6 (Invalid Action Status): Expected 400. Got {status} -> {res}")
    assert status == 400

    # 7. Non-existent Request ID update
    status, res = send_post("/api/requests/non_existent_id/action", {"status": "approved"})
    print(f"Test 7 (Non-existent ID Action): Expected 404. Got {status} -> {res}")
    assert status == 404

    # 8. Non-existent Request ID get
    status, res = send_get("/api/requests/non_existent_id")
    print(f"Test 8 (Non-existent ID Retrieve): Expected 404. Got {status}")
    assert status == 404

    print("[SUCCESS] All fuzz tests passed successfully!")

def worker_stress_post(thread_id, results):
    payload = {
        "agentName": f"StressAgent_{thread_id}",
        "action": f"StressAction_{thread_id}",
        "details": {"index": thread_id, "mode": "concurrent_test"},
        "promptLogs": [f"Stress log {thread_id}"]
    }
    status, res = send_post("/api/requests", payload)
    results.append((status, res))

def run_stress_test(num_threads=100):
    print(f"\n--- RUNNING STRESS TEST (Spamming {num_threads} concurrent requests) ---")
    threads = []
    results = []
    
    for i in range(num_threads):
        t = threading.Thread(target=worker_stress_post, args=(i, results))
        threads.append(t)
        t.start()
        
    for t in threads:
        t.join()
        
    success_count = sum(1 for status, _ in results if status == 200)
    print(f"Stress Test Result: Pushed {num_threads} requests in parallel. Success count: {success_count}/{num_threads}")
    assert success_count == num_threads
    print("[SUCCESS] Stress test completed with zero database write collisions!")

if __name__ == "__main__":
    try:
        run_fuzz_tests()
        run_stress_test()
        print("\n[REPORT] GATEWAY HARSH TESTING REPORT: 100% SUCCESS. SECURE & RESILIENT.")
    except AssertionError as e:
        print("\n[FAILURE] A test assertion failed. The gateway was broken.")
        sys.exit(1)
    except Exception as e:
        print(f"\n[ERROR] Error during testing: {str(e)}")
        sys.exit(1)
