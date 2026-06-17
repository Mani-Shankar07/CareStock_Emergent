#!/usr/bin/env python3
"""
CareStock Backend API Test Suite v2
Tests all endpoints including new analytics, settings, categories, and dispensing v2
"""
import requests
import json
import base64
import os
from datetime import datetime

# Base URL from environment
BASE_URL = os.getenv('NEXT_PUBLIC_BASE_URL', 'https://gynae-inventory-pro.preview.emergentagent.com')
API_URL = f"{BASE_URL}/api"

# Test credentials
ADMIN_USER = {"username": "admin", "password": "admin123"}
USER1 = {"username": "user1", "password": "abcd1234"}
SONA = {"username": "sona", "password": "abcd1234"}

# Global tokens
admin_token = None
user1_token = None
receptionist_token = None

# Test results
results = {
    "passed": 0,
    "failed": 0,
    "tests": []
}

def log_test(name, passed, details=""):
    """Log test result"""
    status = "✅ PASS" if passed else "❌ FAIL"
    print(f"{status}: {name}")
    if details:
        print(f"   Details: {details}")
    results["tests"].append({"name": name, "passed": passed, "details": details})
    if passed:
        results["passed"] += 1
    else:
        results["failed"] += 1

def print_summary():
    """Print test summary"""
    print("\n" + "="*80)
    print(f"TEST SUMMARY: {results['passed']} passed, {results['failed']} failed")
    print("="*80)
    if results["failed"] > 0:
        print("\nFailed tests:")
        for test in results["tests"]:
            if not test["passed"]:
                print(f"  ❌ {test['name']}: {test['details']}")

# ============================================================================
# A) AUTH FLOWS
# ============================================================================

def test_auth_admin_login():
    """Test 1: POST /api/auth/login with admin/admin123"""
    global admin_token
    try:
        resp = requests.post(f"{API_URL}/auth/login", json=ADMIN_USER, timeout=10)
        if resp.status_code != 200:
            log_test("A1: Admin login", False, f"Status {resp.status_code}: {resp.text[:200]}")
            return
        data = resp.json()
        if "token" not in data or "user" not in data:
            log_test("A1: Admin login", False, f"Missing token or user in response: {data}")
            return
        user = data["user"]
        if user.get("role") != "doctor":
            log_test("A1: Admin login", False, f"Expected role=doctor, got {user.get('role')}")
            return
        if user.get("must_reset") != False:
            log_test("A1: Admin login", False, f"Expected must_reset=false, got {user.get('must_reset')}")
            return
        admin_token = data["token"]
        log_test("A1: Admin login", True, f"Token received, role=doctor, must_reset=false")
    except Exception as e:
        log_test("A1: Admin login", False, str(e))

def test_auth_user1_login():
    """Test 2: POST /api/auth/login with user1/abcd1234"""
    global user1_token
    try:
        resp = requests.post(f"{API_URL}/auth/login", json=USER1, timeout=10)
        if resp.status_code != 200:
            log_test("A2: User1 login", False, f"Status {resp.status_code}: {resp.text[:200]}")
            return
        data = resp.json()
        user = data.get("user", {})
        if user.get("must_reset") != True:
            log_test("A2: User1 login", False, f"Expected must_reset=true, got {user.get('must_reset')}")
            return
        user1_token = data["token"]
        log_test("A2: User1 login", True, f"Token received, must_reset=true")
    except Exception as e:
        log_test("A2: User1 login", False, str(e))

def test_auth_bad_credentials():
    """Test 3: POST /api/auth/login with bad credentials"""
    try:
        resp = requests.post(f"{API_URL}/auth/login", json={"username": "baduser", "password": "badpass"}, timeout=10)
        if resp.status_code == 401:
            log_test("A3: Bad credentials", True, "Correctly returned 401")
        else:
            log_test("A3: Bad credentials", False, f"Expected 401, got {resp.status_code}")
    except Exception as e:
        log_test("A3: Bad credentials", False, str(e))

def test_auth_change_password():
    """Test 4: POST /api/auth/change-password with user1's token"""
    global user1_token
    try:
        if not user1_token:
            log_test("A4: Change password", False, "user1_token not available")
            return
        headers = {"Authorization": f"Bearer {user1_token}"}
        resp = requests.post(f"{API_URL}/auth/change-password", 
                           json={"new_password": "newpass99"}, 
                           headers=headers, timeout=10)
        if resp.status_code != 200:
            log_test("A4: Change password", False, f"Status {resp.status_code}: {resp.text[:200]}")
            return
        data = resp.json()
        user = data.get("user", {})
        if user.get("must_reset") != False:
            log_test("A4: Change password", False, f"Expected must_reset=false after change, got {user.get('must_reset')}")
            return
        # Now try to login with new password
        resp2 = requests.post(f"{API_URL}/auth/login", json={"username": "user1", "password": "newpass99"}, timeout=10)
        if resp2.status_code != 200:
            log_test("A4: Change password", False, f"Login with new password failed: {resp2.status_code}")
            return
        user1_token = data["token"]  # Update token
        log_test("A4: Change password", True, "Password changed, must_reset=false, login with new password succeeded")
    except Exception as e:
        log_test("A4: Change password", False, str(e))

def test_auth_change_password_short():
    """Test 5: POST /api/auth/change-password with short password"""
    try:
        if not user1_token:
            log_test("A5: Change password (short)", False, "user1_token not available")
            return
        headers = {"Authorization": f"Bearer {user1_token}"}
        resp = requests.post(f"{API_URL}/auth/change-password", 
                           json={"new_password": "abc"}, 
                           headers=headers, timeout=10)
        if resp.status_code == 400:
            log_test("A5: Change password (short)", True, "Correctly returned 400 for short password")
        else:
            log_test("A5: Change password (short)", False, f"Expected 400, got {resp.status_code}")
    except Exception as e:
        log_test("A5: Change password (short)", False, str(e))

# ============================================================================
# B) SETTINGS
# ============================================================================

def test_settings_get():
    """Test 6: GET /api/settings"""
    try:
        if not admin_token:
            log_test("B6: GET settings", False, "admin_token not available")
            return
        headers = {"Authorization": f"Bearer {admin_token}"}
        resp = requests.get(f"{API_URL}/settings", headers=headers, timeout=10)
        if resp.status_code != 200:
            log_test("B6: GET settings", False, f"Status {resp.status_code}: {resp.text[:200]}")
            return
        data = resp.json()
        settings = data.get("settings", {})
        required_fields = ["clinic_name", "clinic_address", "doctor_names", "staff_names", "network_devices", "currency_symbol"]
        missing = [f for f in required_fields if f not in settings]
        if missing:
            log_test("B6: GET settings", False, f"Missing fields: {missing}")
            return
        log_test("B6: GET settings", True, f"All required fields present")
    except Exception as e:
        log_test("B6: GET settings", False, str(e))

def test_settings_put():
    """Test 7: PUT /api/settings"""
    try:
        if not admin_token:
            log_test("B7: PUT settings", False, "admin_token not available")
            return
        headers = {"Authorization": f"Bearer {admin_token}"}
        body = {
            "clinic_name": "Test Care Clinic",
            "clinic_address": "123 St",
            "clinic_phone": "+91 999",
            "doctor_names": ["Dr. A"],
            "staff_names": ["S1", "S2"],
            "currency_symbol": "₹"
        }
        resp = requests.put(f"{API_URL}/settings", json=body, headers=headers, timeout=10)
        if resp.status_code != 200:
            log_test("B7: PUT settings", False, f"Status {resp.status_code}: {resp.text[:200]}")
            return
        log_test("B7: PUT settings", True, "Settings updated successfully")
    except Exception as e:
        log_test("B7: PUT settings", False, str(e))

def test_settings_get_updated():
    """Test 8: GET /api/settings should return updated clinic_name"""
    try:
        if not admin_token:
            log_test("B8: GET settings (updated)", False, "admin_token not available")
            return
        headers = {"Authorization": f"Bearer {admin_token}"}
        resp = requests.get(f"{API_URL}/settings", headers=headers, timeout=10)
        if resp.status_code != 200:
            log_test("B8: GET settings (updated)", False, f"Status {resp.status_code}")
            return
        data = resp.json()
        clinic_name = data.get("settings", {}).get("clinic_name")
        if clinic_name == "Test Care Clinic":
            log_test("B8: GET settings (updated)", True, "clinic_name updated correctly")
        else:
            log_test("B8: GET settings (updated)", False, f"Expected 'Test Care Clinic', got '{clinic_name}'")
    except Exception as e:
        log_test("B8: GET settings (updated)", False, str(e))

def test_settings_put_receptionist():
    """Test 9: PUT /api/settings with receptionist token should return 403"""
    try:
        if not user1_token:
            log_test("B9: PUT settings (receptionist)", False, "user1_token not available")
            return
        headers = {"Authorization": f"Bearer {user1_token}"}
        resp = requests.put(f"{API_URL}/settings", json={"clinic_name": "Hacked"}, headers=headers, timeout=10)
        if resp.status_code == 403:
            log_test("B9: PUT settings (receptionist)", True, "Correctly returned 403")
        else:
            log_test("B9: PUT settings (receptionist)", False, f"Expected 403, got {resp.status_code}")
    except Exception as e:
        log_test("B9: PUT settings (receptionist)", False, str(e))

# ============================================================================
# C) CATEGORIES
# ============================================================================

def test_categories_get():
    """Test 10: GET /api/categories"""
    try:
        if not admin_token:
            log_test("C10: GET categories", False, "admin_token not available")
            return
        headers = {"Authorization": f"Bearer {admin_token}"}
        resp = requests.get(f"{API_URL}/categories", headers=headers, timeout=10)
        if resp.status_code != 200:
            log_test("C10: GET categories", False, f"Status {resp.status_code}: {resp.text[:200]}")
            return
        data = resp.json()
        cats = data.get("categories", [])
        if len(cats) < 35:
            log_test("C10: GET categories", False, f"Expected >=35 categories, got {len(cats)}")
            return
        top_level = [c for c in cats if c.get("parent_id") is None]
        if len(top_level) < 7:
            log_test("C10: GET categories", False, f"Expected >=7 top-level categories, got {len(top_level)}")
            return
        expected_names = ["Pharmaceutical & Drugs", "Medical Consumables", "Durable Medical Equipment", 
                         "Diagnostics & Monitoring", "Procedural Tools", "Utility", "Administrative & Operational"]
        top_names = [c["name"] for c in top_level]
        missing = [n for n in expected_names if n not in top_names]
        if missing:
            log_test("C10: GET categories", False, f"Missing top-level categories: {missing}")
            return
        log_test("C10: GET categories", True, f"Found {len(cats)} categories, {len(top_level)} top-level")
    except Exception as e:
        log_test("C10: GET categories", False, str(e))

def test_categories_subcategories():
    """Test 11: Verify subcategories exist"""
    try:
        if not admin_token:
            log_test("C11: Verify subcategories", False, "admin_token not available")
            return
        headers = {"Authorization": f"Bearer {admin_token}"}
        resp = requests.get(f"{API_URL}/categories", headers=headers, timeout=10)
        if resp.status_code != 200:
            log_test("C11: Verify subcategories", False, f"Status {resp.status_code}")
            return
        cats = resp.json().get("categories", [])
        # Find Vaccines subcategory
        vaccines = [c for c in cats if c.get("name") == "Vaccines"]
        if not vaccines:
            log_test("C11: Verify subcategories", False, "Vaccines subcategory not found")
            return
        vaccine = vaccines[0]
        if vaccine.get("cold_default") != True:
            log_test("C11: Verify subcategories", False, f"Vaccines cold_default should be true, got {vaccine.get('cold_default')}")
            return
        if vaccine.get("parent_id") is None:
            log_test("C11: Verify subcategories", False, "Vaccines should have parent_id set")
            return
        log_test("C11: Verify subcategories", True, "Vaccines subcategory has cold_default=true and parent_id set")
    except Exception as e:
        log_test("C11: Verify subcategories", False, str(e))

new_category_id = None

def test_categories_post():
    """Test 12: POST /api/categories"""
    global new_category_id
    try:
        if not admin_token:
            log_test("C12: POST categories", False, "admin_token not available")
            return
        headers = {"Authorization": f"Bearer {admin_token}"}
        body = {"name": "Topical Creams", "parent_id": None, "cold_default": False}
        resp = requests.post(f"{API_URL}/categories", json=body, headers=headers, timeout=10)
        if resp.status_code != 200:
            log_test("C12: POST categories", False, f"Status {resp.status_code}: {resp.text[:200]}")
            return
        data = resp.json()
        cat = data.get("category", {})
        new_category_id = cat.get("id")
        if not new_category_id:
            log_test("C12: POST categories", False, "No id returned for new category")
            return
        log_test("C12: POST categories", True, f"Category created with id={new_category_id}")
    except Exception as e:
        log_test("C12: POST categories", False, str(e))

def test_categories_delete():
    """Test 13: DELETE /api/categories/{id}"""
    try:
        if not admin_token or not new_category_id:
            log_test("C13: DELETE categories", False, "admin_token or new_category_id not available")
            return
        headers = {"Authorization": f"Bearer {admin_token}"}
        resp = requests.delete(f"{API_URL}/categories/{new_category_id}", headers=headers, timeout=10)
        if resp.status_code != 200:
            log_test("C13: DELETE categories", False, f"Status {resp.status_code}: {resp.text[:200]}")
            return
        log_test("C13: DELETE categories", True, "Category deleted successfully")
    except Exception as e:
        log_test("C13: DELETE categories", False, str(e))

def test_categories_post_receptionist():
    """Test 14: POST /api/categories with receptionist token should return 403"""
    try:
        if not user1_token:
            log_test("C14: POST categories (receptionist)", False, "user1_token not available")
            return
        headers = {"Authorization": f"Bearer {user1_token}"}
        resp = requests.post(f"{API_URL}/categories", json={"name": "Hacked"}, headers=headers, timeout=10)
        if resp.status_code == 403:
            log_test("C14: POST categories (receptionist)", True, "Correctly returned 403")
        else:
            log_test("C14: POST categories (receptionist)", False, f"Expected 403, got {resp.status_code}")
    except Exception as e:
        log_test("C14: POST categories (receptionist)", False, str(e))

# ============================================================================
# D) AI SCAN
# ============================================================================

scan_id = None
committed_item_id = None

def test_scan_parse():
    """Test 15: POST /api/scan/parse with synthetic image"""
    global scan_id
    try:
        if not admin_token:
            log_test("D15: AI scan parse", False, "admin_token not available")
            return
        # Create a minimal synthetic image data URL (1x1 PNG)
        # For real testing, we'd use a proper invoice image, but this tests the endpoint
        tiny_png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
        image_data_url = f"data:image/png;base64,{tiny_png}"
        
        headers = {"Authorization": f"Bearer {admin_token}"}
        body = {"imageDataUrl": image_data_url}
        resp = requests.post(f"{API_URL}/scan/parse", json=body, headers=headers, timeout=30)
        if resp.status_code != 200:
            log_test("D15: AI scan parse", False, f"Status {resp.status_code}: {resp.text[:300]}")
            return
        data = resp.json()
        if "scanId" not in data or "items" not in data:
            log_test("D15: AI scan parse", False, f"Missing scanId or items in response")
            return
        scan_id = data["scanId"]
        log_test("D15: AI scan parse", True, f"Scan parsed, scanId={scan_id}, items count={len(data.get('items', []))}")
    except Exception as e:
        log_test("D15: AI scan parse", False, str(e))

def test_scan_commit():
    """Test 16: POST /api/scan/commit"""
    global committed_item_id
    try:
        if not admin_token:
            log_test("D16: AI scan commit", False, "admin_token not available")
            return
        # Create synthetic items with new fields
        items = [{
            "name": "Amoxicillin 500mg",
            "dosage": "500mg",
            "category": "medicine",
            "batch_number": "A123",
            "quantity": 30,
            "unit": "tablets",
            "expiry_date": "2026-09-30",
            "unit_price": 5.00,
            "mrp": 8.50,
            "cold_storage": False
        }]
        headers = {"Authorization": f"Bearer {admin_token}"}
        body = {
            "scanId": scan_id,
            "items": items,
            "vendor_name": "Test Vendor",
            "invoice_number": "INV-001",
            "invoice_date": "2025-01-15"
        }
        resp = requests.post(f"{API_URL}/scan/commit", json=body, headers=headers, timeout=10)
        if resp.status_code != 200:
            log_test("D16: AI scan commit", False, f"Status {resp.status_code}: {resp.text[:200]}")
            return
        data = resp.json()
        if not data.get("success"):
            log_test("D16: AI scan commit", False, f"Commit failed: {data}")
            return
        log_test("D16: AI scan commit", True, f"Items committed, stock_invoice_number={data.get('stock_invoice_number')}")
    except Exception as e:
        log_test("D16: AI scan commit", False, str(e))

# ============================================================================
# E) INVENTORY
# ============================================================================

paracetamol_id = None

def test_inventory_get():
    """Test 17: GET /api/inventory"""
    global committed_item_id
    try:
        if not admin_token:
            log_test("E17: GET inventory", False, "admin_token not available")
            return
        headers = {"Authorization": f"Bearer {admin_token}"}
        resp = requests.get(f"{API_URL}/inventory", headers=headers, timeout=10)
        if resp.status_code != 200:
            log_test("E17: GET inventory", False, f"Status {resp.status_code}: {resp.text[:200]}")
            return
        data = resp.json()
        items = data.get("items", [])
        # Check if Amoxicillin from commit is present
        amox = [i for i in items if "Amoxicillin" in i.get("name", "")]
        if amox:
            committed_item_id = amox[0].get("id")
            log_test("E17: GET inventory", True, f"Found {len(items)} items, including Amoxicillin from commit")
        else:
            log_test("E17: GET inventory", False, f"Amoxicillin not found in inventory")
    except Exception as e:
        log_test("E17: GET inventory", False, str(e))

def test_inventory_search():
    """Test 18: GET /api/inventory/search?q=amox"""
    try:
        if not admin_token:
            log_test("E18: GET inventory/search", False, "admin_token not available")
            return
        headers = {"Authorization": f"Bearer {admin_token}"}
        resp = requests.get(f"{API_URL}/inventory/search?q=amox", headers=headers, timeout=10)
        if resp.status_code != 200:
            log_test("E18: GET inventory/search", False, f"Status {resp.status_code}: {resp.text[:200]}")
            return
        data = resp.json()
        items = data.get("items", [])
        if len(items) > 15:
            log_test("E18: GET inventory/search", False, f"Expected max 15 items, got {len(items)}")
            return
        # Check that all items have quantity > 0
        zero_qty = [i for i in items if i.get("quantity", 0) <= 0]
        if zero_qty:
            log_test("E18: GET inventory/search", False, f"Found items with quantity <= 0")
            return
        log_test("E18: GET inventory/search", True, f"Found {len(items)} matching items with quantity>0")
    except Exception as e:
        log_test("E18: GET inventory/search", False, str(e))

def test_inventory_post():
    """Test 19: POST /api/inventory"""
    global paracetamol_id
    try:
        if not admin_token:
            log_test("E19: POST inventory", False, "admin_token not available")
            return
        headers = {"Authorization": f"Bearer {admin_token}"}
        body = {
            "name": "Paracetamol 500mg",
            "dosage": "500mg",
            "category": "medicine",
            "batch_number": "PB1",
            "quantity": 100,
            "unit": "tablets",
            "expiry_date": "2026-12-31",
            "unit_price": 1.5,
            "mrp": 2.5,
            "cold_storage": False
        }
        resp = requests.post(f"{API_URL}/inventory", json=body, headers=headers, timeout=10)
        if resp.status_code != 200:
            log_test("E19: POST inventory", False, f"Status {resp.status_code}: {resp.text[:200]}")
            return
        data = resp.json()
        item = data.get("item", {})
        paracetamol_id = item.get("id")
        if not paracetamol_id:
            log_test("E19: POST inventory", False, "No id returned for new item")
            return
        log_test("E19: POST inventory", True, f"Paracetamol added with id={paracetamol_id}")
    except Exception as e:
        log_test("E19: POST inventory", False, str(e))

def test_inventory_patch():
    """Test 20: PATCH /api/inventory/{id}"""
    try:
        if not admin_token or not paracetamol_id:
            log_test("E20: PATCH inventory", False, "admin_token or paracetamol_id not available")
            return
        headers = {"Authorization": f"Bearer {admin_token}"}
        resp = requests.patch(f"{API_URL}/inventory/{paracetamol_id}", json={"quantity": 90}, headers=headers, timeout=10)
        if resp.status_code != 200:
            log_test("E20: PATCH inventory", False, f"Status {resp.status_code}: {resp.text[:200]}")
            return
        # Verify via GET
        resp2 = requests.get(f"{API_URL}/inventory", headers=headers, timeout=10)
        items = resp2.json().get("items", [])
        para = [i for i in items if i.get("id") == paracetamol_id]
        if not para:
            log_test("E20: PATCH inventory", False, "Paracetamol not found after PATCH")
            return
        if para[0].get("quantity") != 90:
            log_test("E20: PATCH inventory", False, f"Expected quantity=90, got {para[0].get('quantity')}")
            return
        log_test("E20: PATCH inventory", True, "Quantity updated to 90")
    except Exception as e:
        log_test("E20: PATCH inventory", False, str(e))

def test_inventory_post_receptionist():
    """Test 21: POST /api/inventory with receptionist token should return 403"""
    try:
        if not user1_token:
            log_test("E21: POST inventory (receptionist)", False, "user1_token not available")
            return
        headers = {"Authorization": f"Bearer {user1_token}"}
        resp = requests.post(f"{API_URL}/inventory", json={"name": "Hacked"}, headers=headers, timeout=10)
        if resp.status_code == 403:
            log_test("E21: POST inventory (receptionist)", True, "Correctly returned 403")
        else:
            log_test("E21: POST inventory (receptionist)", False, f"Expected 403, got {resp.status_code}")
    except Exception as e:
        log_test("E21: POST inventory (receptionist)", False, str(e))

def test_inventory_delete_receptionist():
    """Test 22: DELETE /api/inventory/{id} with receptionist token should return 403"""
    try:
        if not user1_token or not paracetamol_id:
            log_test("E22: DELETE inventory (receptionist)", False, "user1_token or paracetamol_id not available")
            return
        headers = {"Authorization": f"Bearer {user1_token}"}
        resp = requests.delete(f"{API_URL}/inventory/{paracetamol_id}", headers=headers, timeout=10)
        if resp.status_code == 403:
            log_test("E22: DELETE inventory (receptionist)", True, "Correctly returned 403")
        else:
            log_test("E22: DELETE inventory (receptionist)", False, f"Expected 403, got {resp.status_code}")
    except Exception as e:
        log_test("E22: DELETE inventory (receptionist)", False, str(e))

# ============================================================================
# F) DISPENSING v2
# ============================================================================

dispensing_invoice_number = None

def test_dispensing_post():
    """Test 23: POST /api/dispensing with discount and payment_method"""
    global dispensing_invoice_number
    try:
        if not user1_token or not paracetamol_id:
            log_test("F23: POST dispensing", False, "user1_token or paracetamol_id not available")
            return
        headers = {"Authorization": f"Bearer {user1_token}"}
        body = {
            "patient_name": "Test Patient",
            "patient_phone": "+91 1234",
            "notes": "Test notes",
            "items": [{
                "inventory_id": paracetamol_id,
                "quantity": 5,
                "unit_price": 2.5
            }],
            "discount_pct": 10,
            "payment_method": "UPI"
        }
        resp = requests.post(f"{API_URL}/dispensing", json=body, headers=headers, timeout=10)
        if resp.status_code != 200:
            log_test("F23: POST dispensing", False, f"Status {resp.status_code}: {resp.text[:200]}")
            return
        data = resp.json()
        invoice = data.get("invoice", {})
        dispensing_invoice_number = invoice.get("invoice_number")
        
        # Verify calculations
        subtotal = invoice.get("subtotal")
        discount_amount = invoice.get("discount_amount")
        total = invoice.get("total")
        
        expected_subtotal = 5 * 2.5  # 12.5
        expected_discount = expected_subtotal * 0.1  # 1.25
        expected_total = expected_subtotal - expected_discount  # 11.25
        
        if abs(subtotal - expected_subtotal) > 0.01:
            log_test("F23: POST dispensing", False, f"Expected subtotal={expected_subtotal}, got {subtotal}")
            return
        if abs(discount_amount - expected_discount) > 0.01:
            log_test("F23: POST dispensing", False, f"Expected discount_amount={expected_discount}, got {discount_amount}")
            return
        if abs(total - expected_total) > 0.01:
            log_test("F23: POST dispensing", False, f"Expected total={expected_total}, got {total}")
            return
        
        # Verify invoice number format
        if not dispensing_invoice_number or not dispensing_invoice_number.startswith("DISP-"):
            log_test("F23: POST dispensing", False, f"Invalid invoice_number format: {dispensing_invoice_number}")
            return
        
        # Verify payment_method
        if invoice.get("payment_method") != "UPI":
            log_test("F23: POST dispensing", False, f"Expected payment_method=UPI, got {invoice.get('payment_method')}")
            return
        
        # Verify clinic_snapshot
        if "clinic_snapshot" not in invoice:
            log_test("F23: POST dispensing", False, "Missing clinic_snapshot in invoice")
            return
        
        log_test("F23: POST dispensing", True, f"Invoice {dispensing_invoice_number} created, subtotal={subtotal}, discount={discount_amount}, total={total}")
    except Exception as e:
        log_test("F23: POST dispensing", False, str(e))

def test_dispensing_inventory_deduction():
    """Test 24: Verify GET /api/inventory shows paracetamol quantity reduced by 5"""
    try:
        if not admin_token or not paracetamol_id:
            log_test("F24: Dispensing inventory deduction", False, "admin_token or paracetamol_id not available")
            return
        headers = {"Authorization": f"Bearer {admin_token}"}
        resp = requests.get(f"{API_URL}/inventory", headers=headers, timeout=10)
        if resp.status_code != 200:
            log_test("F24: Dispensing inventory deduction", False, f"Status {resp.status_code}")
            return
        items = resp.json().get("items", [])
        para = [i for i in items if i.get("id") == paracetamol_id]
        if not para:
            log_test("F24: Dispensing inventory deduction", False, "Paracetamol not found")
            return
        # Was 90 after PATCH, should now be 85 after dispensing 5
        expected_qty = 85
        actual_qty = para[0].get("quantity")
        if actual_qty != expected_qty:
            log_test("F24: Dispensing inventory deduction", False, f"Expected quantity={expected_qty}, got {actual_qty}")
            return
        log_test("F24: Dispensing inventory deduction", True, f"Quantity correctly reduced to {actual_qty}")
    except Exception as e:
        log_test("F24: Dispensing inventory deduction", False, str(e))

# ============================================================================
# G) ANALYTICS
# ============================================================================

def test_analytics_monthly():
    """Test 25: GET /api/analytics/monthly"""
    try:
        if not admin_token:
            log_test("G25: GET analytics/monthly", False, "admin_token not available")
            return
        headers = {"Authorization": f"Bearer {admin_token}"}
        resp = requests.get(f"{API_URL}/analytics/monthly", headers=headers, timeout=10)
        if resp.status_code != 200:
            log_test("G25: GET analytics/monthly", False, f"Status {resp.status_code}: {resp.text[:200]}")
            return
        data = resp.json()
        if "thisMonth" not in data or "lastMonth" not in data:
            log_test("G25: GET analytics/monthly", False, "Missing thisMonth or lastMonth")
            return
        this_month = data["thisMonth"]
        required_fields = ["month", "revenue", "stockSpent", "invoicesRaised", "profit"]
        missing = [f for f in required_fields if f not in this_month]
        if missing:
            log_test("G25: GET analytics/monthly", False, f"Missing fields in thisMonth: {missing}")
            return
        # Verify revenue reflects the dispensing we just created
        if this_month["revenue"] < 11.25:  # Should be at least our dispensing total
            log_test("G25: GET analytics/monthly", False, f"Expected revenue >= 11.25, got {this_month['revenue']}")
            return
        log_test("G25: GET analytics/monthly", True, f"thisMonth revenue={this_month['revenue']}, invoicesRaised={this_month['invoicesRaised']}")
    except Exception as e:
        log_test("G25: GET analytics/monthly", False, str(e))

def test_analytics_velocity():
    """Test 26: GET /api/analytics/velocity"""
    try:
        if not admin_token:
            log_test("G26: GET analytics/velocity", False, "admin_token not available")
            return
        headers = {"Authorization": f"Bearer {admin_token}"}
        resp = requests.get(f"{API_URL}/analytics/velocity", headers=headers, timeout=10)
        if resp.status_code != 200:
            log_test("G26: GET analytics/velocity", False, f"Status {resp.status_code}: {resp.text[:200]}")
            return
        data = resp.json()
        if "highRunning" not in data or "dead" not in data:
            log_test("G26: GET analytics/velocity", False, "Missing highRunning or dead")
            return
        high_running = data["highRunning"]
        # Check if Paracetamol is in highRunning
        para_in_high = [i for i in high_running if "Paracetamol" in i.get("name", "")]
        if not para_in_high:
            log_test("G26: GET analytics/velocity", False, "Paracetamol not found in highRunning")
            return
        para = para_in_high[0]
        if para.get("qty") != 5:
            log_test("G26: GET analytics/velocity", False, f"Expected Paracetamol qty=5, got {para.get('qty')}")
            return
        log_test("G26: GET analytics/velocity", True, f"Paracetamol in highRunning with qty=5, revenue={para.get('revenue')}")
    except Exception as e:
        log_test("G26: GET analytics/velocity", False, str(e))

def test_analytics_monthly_receptionist():
    """Test 27: GET /api/analytics/monthly with receptionist token should return 403"""
    try:
        if not user1_token:
            log_test("G27: GET analytics/monthly (receptionist)", False, "user1_token not available")
            return
        headers = {"Authorization": f"Bearer {user1_token}"}
        resp = requests.get(f"{API_URL}/analytics/monthly", headers=headers, timeout=10)
        if resp.status_code == 403:
            log_test("G27: GET analytics/monthly (receptionist)", True, "Correctly returned 403")
        else:
            log_test("G27: GET analytics/monthly (receptionist)", False, f"Expected 403, got {resp.status_code}")
    except Exception as e:
        log_test("G27: GET analytics/monthly (receptionist)", False, str(e))

# ============================================================================
# H) FINANCIAL REPORT
# ============================================================================

def test_financial_report():
    """Test 28: GET /api/reports/financial?fy=2025"""
    try:
        if not admin_token:
            log_test("H28: GET reports/financial", False, "admin_token not available")
            return
        headers = {"Authorization": f"Bearer {admin_token}"}
        resp = requests.get(f"{API_URL}/reports/financial?fy=2025", headers=headers, timeout=10)
        if resp.status_code != 200:
            log_test("H28: GET reports/financial", False, f"Status {resp.status_code}: {resp.text[:200]}")
            return
        data = resp.json()
        required_fields = ["fy", "period", "turnover", "cogs", "gross_profit", "dispensing_invoices", "vendor_invoices", "months"]
        missing = [f for f in required_fields if f not in data]
        if missing:
            log_test("H28: GET reports/financial", False, f"Missing fields: {missing}")
            return
        if data["fy"] != "FY 2025-26":
            log_test("H28: GET reports/financial", False, f"Expected fy='FY 2025-26', got '{data['fy']}'")
            return
        months = data.get("months", [])
        if len(months) != 12:
            log_test("H28: GET reports/financial", False, f"Expected 12 months, got {len(months)}")
            return
        # Verify months cover Apr 2025 - Mar 2026
        first_month = months[0].get("month")
        last_month = months[11].get("month")
        if first_month != "2025-04":
            log_test("H28: GET reports/financial", False, f"Expected first month=2025-04, got {first_month}")
            return
        if last_month != "2026-03":
            log_test("H28: GET reports/financial", False, f"Expected last month=2026-03, got {last_month}")
            return
        log_test("H28: GET reports/financial", True, f"FY report for 2025-26, turnover={data['turnover']}, months=12")
    except Exception as e:
        log_test("H28: GET reports/financial", False, str(e))

def test_financial_report_receptionist():
    """Test 29: GET /api/reports/financial with receptionist token should return 403"""
    try:
        if not user1_token:
            log_test("H29: GET reports/financial (receptionist)", False, "user1_token not available")
            return
        headers = {"Authorization": f"Bearer {user1_token}"}
        resp = requests.get(f"{API_URL}/reports/financial?fy=2025", headers=headers, timeout=10)
        if resp.status_code == 403:
            log_test("H29: GET reports/financial (receptionist)", True, "Correctly returned 403")
        else:
            log_test("H29: GET reports/financial (receptionist)", False, f"Expected 403, got {resp.status_code}")
    except Exception as e:
        log_test("H29: GET reports/financial (receptionist)", False, str(e))

# ============================================================================
# I) EMR WEBHOOK
# ============================================================================

def test_emr_webhook_deduct():
    """Test 30: POST /api/inventory/deduct (unauthenticated)"""
    try:
        if not paracetamol_id:
            log_test("I30: EMR webhook deduct", False, "paracetamol_id not available")
            return
        body = {
            "source": "emr-test",
            "items": [{
                "name": "Paracetamol 500mg",
                "quantity": 3
            }]
        }
        resp = requests.post(f"{API_URL}/inventory/deduct", json=body, timeout=10)
        if resp.status_code != 200:
            log_test("I30: EMR webhook deduct", False, f"Status {resp.status_code}: {resp.text[:200]}")
            return
        data = resp.json()
        if not data.get("success"):
            log_test("I30: EMR webhook deduct", False, f"Deduct failed: {data}")
            return
        results = data.get("results", [])
        if not results:
            log_test("I30: EMR webhook deduct", False, "No results returned")
            return
        result = results[0]
        if result.get("fulfilled") != 3:
            log_test("I30: EMR webhook deduct", False, f"Expected fulfilled=3, got {result.get('fulfilled')}")
            return
        log_test("I30: EMR webhook deduct", True, f"Deducted 3 units, fulfilled={result.get('fulfilled')}")
    except Exception as e:
        log_test("I30: EMR webhook deduct", False, str(e))

def test_emr_webhook_inventory_check():
    """Test 31: Verify inventory shows further reduced quantity"""
    try:
        if not admin_token or not paracetamol_id:
            log_test("I31: EMR webhook inventory check", False, "admin_token or paracetamol_id not available")
            return
        headers = {"Authorization": f"Bearer {admin_token}"}
        resp = requests.get(f"{API_URL}/inventory", headers=headers, timeout=10)
        if resp.status_code != 200:
            log_test("I31: EMR webhook inventory check", False, f"Status {resp.status_code}")
            return
        items = resp.json().get("items", [])
        para = [i for i in items if i.get("id") == paracetamol_id]
        if not para:
            log_test("I31: EMR webhook inventory check", False, "Paracetamol not found")
            return
        # Was 85 after dispensing, should now be 82 after EMR deduct of 3
        expected_qty = 82
        actual_qty = para[0].get("quantity")
        if actual_qty != expected_qty:
            log_test("I31: EMR webhook inventory check", False, f"Expected quantity={expected_qty}, got {actual_qty}")
            return
        log_test("I31: EMR webhook inventory check", True, f"Quantity correctly reduced to {actual_qty}")
    except Exception as e:
        log_test("I31: EMR webhook inventory check", False, str(e))

# ============================================================================
# J) HISTORY
# ============================================================================

def test_vendor_invoices_get():
    """Test 32: GET /api/vendor-invoices"""
    try:
        if not admin_token:
            log_test("J32: GET vendor-invoices", False, "admin_token not available")
            return
        headers = {"Authorization": f"Bearer {admin_token}"}
        resp = requests.get(f"{API_URL}/vendor-invoices", headers=headers, timeout=10)
        if resp.status_code != 200:
            log_test("J32: GET vendor-invoices", False, f"Status {resp.status_code}: {resp.text[:200]}")
            return
        data = resp.json()
        invoices = data.get("invoices", [])
        # Should include the scan/commit invoice
        stk_invoices = [i for i in invoices if i.get("stock_invoice_number", "").startswith("STK-")]
        if not stk_invoices:
            log_test("J32: GET vendor-invoices", False, "No STK invoices found")
            return
        log_test("J32: GET vendor-invoices", True, f"Found {len(invoices)} vendor invoices, including scan/commit invoice")
    except Exception as e:
        log_test("J32: GET vendor-invoices", False, str(e))

def test_dispensing_get():
    """Test 33: GET /api/dispensing"""
    try:
        if not admin_token:
            log_test("J33: GET dispensing", False, "admin_token not available")
            return
        headers = {"Authorization": f"Bearer {admin_token}"}
        resp = requests.get(f"{API_URL}/dispensing", headers=headers, timeout=10)
        if resp.status_code != 200:
            log_test("J33: GET dispensing", False, f"Status {resp.status_code}: {resp.text[:200]}")
            return
        data = resp.json()
        invoices = data.get("invoices", [])
        # Should include the dispensing invoice from test 23
        if dispensing_invoice_number:
            matching = [i for i in invoices if i.get("invoice_number") == dispensing_invoice_number]
            if not matching:
                log_test("J33: GET dispensing", False, f"Dispensing invoice {dispensing_invoice_number} not found")
                return
        log_test("J33: GET dispensing", True, f"Found {len(invoices)} dispensing invoices")
    except Exception as e:
        log_test("J33: GET dispensing", False, str(e))

def test_dashboard_stats():
    """Test 34: GET /api/dashboard/stats"""
    try:
        if not admin_token:
            log_test("J34: GET dashboard/stats", False, "admin_token not available")
            return
        headers = {"Authorization": f"Bearer {admin_token}"}
        resp = requests.get(f"{API_URL}/dashboard/stats", headers=headers, timeout=10)
        if resp.status_code != 200:
            log_test("J34: GET dashboard/stats", False, f"Status {resp.status_code}: {resp.text[:200]}")
            return
        data = resp.json()
        required_fields = ["totalItems", "lowStock", "expiringSoon", "dispensing", "recent"]
        missing = [f for f in required_fields if f not in data]
        if missing:
            log_test("J34: GET dashboard/stats", False, f"Missing fields: {missing}")
            return
        log_test("J34: GET dashboard/stats", True, f"All fields present: totalItems={data['totalItems']}, dispensing={data['dispensing']}")
    except Exception as e:
        log_test("J34: GET dashboard/stats", False, str(e))

# ============================================================================
# MAIN
# ============================================================================

def main():
    print("="*80)
    print("CareStock Backend API Test Suite v2")
    print(f"Base URL: {BASE_URL}")
    print("="*80)
    print()
    
    # A) AUTH FLOWS
    print("A) AUTH FLOWS")
    test_auth_admin_login()
    test_auth_user1_login()
    test_auth_bad_credentials()
    test_auth_change_password()
    test_auth_change_password_short()
    print()
    
    # B) SETTINGS
    print("B) SETTINGS")
    test_settings_get()
    test_settings_put()
    test_settings_get_updated()
    test_settings_put_receptionist()
    print()
    
    # C) CATEGORIES
    print("C) CATEGORIES")
    test_categories_get()
    test_categories_subcategories()
    test_categories_post()
    test_categories_delete()
    test_categories_post_receptionist()
    print()
    
    # D) AI SCAN
    print("D) AI SCAN")
    test_scan_parse()
    test_scan_commit()
    print()
    
    # E) INVENTORY
    print("E) INVENTORY")
    test_inventory_get()
    test_inventory_search()
    test_inventory_post()
    test_inventory_patch()
    test_inventory_post_receptionist()
    test_inventory_delete_receptionist()
    print()
    
    # F) DISPENSING v2
    print("F) DISPENSING v2")
    test_dispensing_post()
    test_dispensing_inventory_deduction()
    print()
    
    # G) ANALYTICS
    print("G) ANALYTICS")
    test_analytics_monthly()
    test_analytics_velocity()
    test_analytics_monthly_receptionist()
    print()
    
    # H) FINANCIAL REPORT
    print("H) FINANCIAL REPORT")
    test_financial_report()
    test_financial_report_receptionist()
    print()
    
    # I) EMR WEBHOOK
    print("I) EMR WEBHOOK")
    test_emr_webhook_deduct()
    test_emr_webhook_inventory_check()
    print()
    
    # J) HISTORY
    print("J) HISTORY")
    test_vendor_invoices_get()
    test_dispensing_get()
    test_dashboard_stats()
    print()
    
    print_summary()

if __name__ == "__main__":
    main()
