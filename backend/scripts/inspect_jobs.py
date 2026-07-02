import os
import sys
import json
import sqlite3

sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from backend.services.mongodb_service import MongoDBService, SQLiteFallbackService

# MongoDB
all_jobs = MongoDBService.find_all("jobs", limit=1000)
print(f"Total jobs in MongoDB Atlas: {len(all_jobs)}")
for j in all_jobs:
    print(f"MongoDB ID: {j.get('_id') or j.get('id')}, Title: {j.get('title')}, Company: {j.get('company')}")

# SQLite
db_path = SQLiteFallbackService.DB_PATH
print(f"\nSQLite database path: {db_path}")
if os.path.exists(db_path):
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    try:
        cursor = conn.execute("SELECT id, doc FROM jobs")
        rows = cursor.fetchall()
        print(f"Total jobs in SQLite: {len(rows)}")
        for r in rows:
            doc = json.loads(r["doc"])
            print(f"SQLite ID: {r['id']}, Title: {doc.get('title')}, Company: {doc.get('company')}")
    except Exception as e:
        print(f"Failed to query SQLite: {e}")
    finally:
        conn.close()
else:
    print("SQLite database file does not exist.")
