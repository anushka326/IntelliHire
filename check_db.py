import os
import sys
from datetime import datetime

# Add root folder to python path so we can import modules
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from backend.services.mongodb_service import MongoDBService

def main():
    print("MONGODB_URI:", os.getenv("MONGODB_URI"))
    print("MONGODB_DB_NAME:", os.getenv("MONGODB_DB_NAME"))
    try:
        users = MongoDBService.find_all("users", limit=100)
        print("Users in database:")
        for u in users:
            print(f"- Username: {u.get('username')}, Role: {u.get('role')}, Active: {u.get('is_active')}")
        
        jobs = MongoDBService.find_all("jobs", limit=100)
        print("\nJobs in database:")
        for j in jobs:
            print(f"- ID: {j.get('_id')}, Title: {j.get('title')}, Created By: {j.get('created_by')}")
    except Exception as e:
        print("Error checking database:", e)

if __name__ == "__main__":
    main()
