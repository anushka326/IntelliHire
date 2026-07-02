import os
import logging
import sqlite3
import json
import uuid
from bson import ObjectId
from pymongo import MongoClient
from pymongo.errors import ConfigurationError, ConnectionFailure, ServerSelectionTimeoutError
from dotenv import load_dotenv

# Find .env inside the backend folder relative to this file
backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
env_path = os.path.join(backend_dir, ".env")
load_dotenv(dotenv_path=env_path)

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("mongodb_service")

MONGODB_URI = os.getenv("MONGODB_URI")
DB_NAME = os.getenv("MONGODB_DB_NAME", "intellihire")
USE_FALLBACK = not MONGODB_URI

class SQLiteFallbackService:
    DB_PATH = os.path.join(backend_dir, "data", "local_db.sqlite")

    @classmethod
    def _get_conn(cls):
        os.makedirs(os.path.dirname(cls.DB_PATH), exist_ok=True)
        conn = sqlite3.connect(cls.DB_PATH)
        conn.row_factory = sqlite3.Row
        return conn

    @classmethod
    def _init_table(cls, conn, table_name):
        conn.execute(f"CREATE TABLE IF NOT EXISTS {table_name} (id TEXT PRIMARY KEY, doc TEXT)")
        conn.commit()

    @classmethod
    def insert_one(cls, collection_name, document):
        SQLiteCollectionFallback.clear_cache()
        doc = dict(document)
        if "_id" not in doc:
            doc["_id"] = str(uuid.uuid4())
        elif isinstance(doc["_id"], ObjectId):
            doc["_id"] = str(doc["_id"])
        
        doc_id = doc["_id"]
        
        with cls._get_conn() as conn:
            cls._init_table(conn, collection_name)
            conn.execute(
                f"INSERT OR REPLACE INTO {collection_name} (id, doc) VALUES (?, ?)",
                (doc_id, json.dumps(doc, default=str))
            )
            conn.commit()
        return doc_id

    @classmethod
    def insert_many(cls, collection_name, documents):
        SQLiteCollectionFallback.clear_cache()
        ids = []
        with cls._get_conn() as conn:
            cls._init_table(conn, collection_name)
            for document in documents:
                doc = dict(document)
                if "_id" not in doc:
                    doc["_id"] = str(uuid.uuid4())
                elif isinstance(doc["_id"], ObjectId):
                    doc["_id"] = str(doc["_id"])
                
                doc_id = doc["_id"]
                conn.execute(
                    f"INSERT OR REPLACE INTO {collection_name} (id, doc) VALUES (?, ?)",
                    (doc_id, json.dumps(doc, default=str))
                )
                ids.append(doc_id)
            conn.commit()
        return ids

    @classmethod
    def find_one(cls, collection_name, query):
        docs = cls.find_all(collection_name, query, limit=1)
        return docs[0] if docs else None

    @classmethod
    def find_all(cls, collection_name, query=None, limit=100, skip=0, sort=None):
        if collection_name == "candidates":
            return cls._find_candidates_sql(query, limit, skip, sort)
            
        with cls._get_conn() as conn:
            cls._init_table(conn, collection_name)
            cursor = conn.execute(f"SELECT doc FROM {collection_name}")
            rows = cursor.fetchall()
        
        results = []
        for row in rows:
            try:
                doc = json.loads(row["doc"])
                if cls._match_query(doc, query):
                    results.append(doc)
            except Exception:
                continue
        
        if sort:
            # sort is list of tuples, e.g. [('field', -1)]
            for field, order in reversed(sort):
                reverse = (order == -1)
                results.sort(key=lambda x: x.get(field) or "", reverse=reverse)

        return results[skip : skip + limit]

    @classmethod
    def update_one(cls, collection_name, query, update_data):
        doc = cls.find_one(collection_name, query)
        if not doc:
            doc = {}
            if isinstance(query, dict):
                for k, v in query.items():
                    if not k.startswith("$"):
                        doc[k] = v
        
        if "$set" in update_data:
            doc.update(update_data["$set"])
        else:
            doc.update(update_data)
            
        cls.insert_one(collection_name, doc)
        return True

    @classmethod
    def delete_one(cls, collection_name, query):
        SQLiteCollectionFallback.clear_cache()
        doc = cls.find_one(collection_name, query)
        if not doc:
            return False
        
        doc_id = doc["_id"]
        with cls._get_conn() as conn:
            cls._init_table(conn, collection_name)
            conn.execute(f"DELETE FROM {collection_name} WHERE id = ?", (doc_id,))
            conn.commit()
        return True

    @classmethod
    def delete_many(cls, collection_name, query):
        SQLiteCollectionFallback.clear_cache()
        if not query:
            with cls._get_conn() as conn:
                cls._init_table(conn, collection_name)
                conn.execute(f"DELETE FROM {collection_name}")
                conn.commit()
            return True
        
        docs = cls.find_all(collection_name, query, limit=100000)
        if not docs:
            return False
        ids = [d["_id"] for d in docs]
        with cls._get_conn() as conn:
            cls._init_table(conn, collection_name)
            for doc_id in ids:
                conn.execute(f"DELETE FROM {collection_name} WHERE id = ?", (doc_id,))
            conn.commit()
        return True

    @classmethod
    def _match_query(cls, doc, query):
        if not query:
            return True
        for qkey, qval in query.items():
            if qkey == "candidate_id" and isinstance(qval, dict) and "$in" in qval:
                if doc.get("candidate_id") not in qval["$in"]:
                    return False
            elif qkey == "skills.name" and isinstance(qval, dict) and "$all" in qval:
                skills_in_doc = [s.get("name").lower() for s in doc.get("skills", []) if isinstance(s, dict) and s.get("name")]
                if not all(s.lower() in skills_in_doc for s in qval["$all"]):
                    return False
            elif qkey == "profile.years_of_experience" and isinstance(qval, dict):
                exp = doc.get("profile", {}).get("years_of_experience", 0)
                for op, val in qval.items():
                    if op == "$gte" and exp < val:
                        return False
                    elif op == "$lte" and exp > val:
                        return False
            elif qkey == "_id" or qkey == "id":
                val = doc.get("_id") or doc.get("id")
                if str(val) != str(qval):
                    return False
            else:
                # Simple field match or nested path matching
                # Resolve nested path
                val = doc
                if "." in qkey:
                    for part in qkey.split("."):
                        if isinstance(val, dict):
                            val = val.get(part)
                        else:
                            val = None
                            break
                else:
                    val = doc.get(qkey)

                if isinstance(qval, dict) and any(k.startswith('$') for k in qval):
                    if "$ne" in qval:
                        if val == qval["$ne"]:
                            return False
                    elif "$in" in qval:
                        if val not in qval["$in"]:
                            return False
                    elif "$nin" in qval:
                        if val in qval["$nin"]:
                            return False
                    elif "$gt" in qval:
                        if val is None or val <= qval["$gt"]:
                            return False
                    elif "$lt" in qval:
                        if val is None or val >= qval["$lt"]:
                            return False
                    elif "$gte" in qval:
                        if val is None or val < qval["$gte"]:
                            return False
                    elif "$lte" in qval:
                        if val is None or val > qval["$lte"]:
                            return False
                elif val != qval:
                    return False
        return True

    @classmethod
    def _build_candidates_sql(cls, query):
        where_clauses = []
        params = []
        if not query:
            return "", []
        
        # Check for $and
        if "$and" in query:
            and_clauses = []
            for q in query["$and"]:
                sub_sql, sub_params = cls._build_candidates_sql(q)
                if sub_sql:
                    and_clauses.append(f"({sub_sql})")
                    params.extend(sub_params)
            if and_clauses:
                where_clauses.append(" AND ".join(and_clauses))
                
        # Check for $or
        elif "$or" in query:
            or_clauses = []
            for q in query["$or"]:
                sub_sql, sub_params = cls._build_candidates_sql(q)
                if sub_sql:
                    or_clauses.append(f"({sub_sql})")
                    params.extend(sub_params)
            if or_clauses:
                where_clauses.append("(" + " OR ".join(or_clauses) + ")")
        
        # Normal fields
        for k, v in query.items():
            if k in ["$and", "$or"]:
                continue
            
            if k == "candidate_id" or k == "_id" or k == "id":
                if isinstance(v, dict) and "$in" in v:
                    in_list = v["$in"]
                    if in_list:
                        placeholders = ", ".join(["?"] * len(in_list))
                        where_clauses.append(f"id IN ({placeholders})")
                        params.extend([str(item) for item in in_list])
                    else:
                        where_clauses.append("1 = 0")
                else:
                    where_clauses.append("id = ?")
                    params.append(str(v))
                    
            elif k == "is_honeypot":
                if isinstance(v, dict) and "$ne" in v:
                    where_clauses.append("json_extract(doc, '$.is_honeypot') IS NOT 1")
                elif v is True:
                    where_clauses.append("json_extract(doc, '$.is_honeypot') = 1")
                else:
                    where_clauses.append("json_extract(doc, '$.is_honeypot') IS NOT 1")
                    
            elif k == "profile.years_of_experience":
                if isinstance(v, dict):
                    for op, val in v.items():
                        if op == "$gte":
                            where_clauses.append("CAST(json_extract(doc, '$.profile.years_of_experience') AS REAL) >= ?")
                            params.append(float(val))
                        elif op == "$lte":
                            where_clauses.append("CAST(json_extract(doc, '$.profile.years_of_experience') AS REAL) <= ?")
                            params.append(float(val))
                else:
                    where_clauses.append("CAST(json_extract(doc, '$.profile.years_of_experience') AS REAL) = ?")
                    params.append(float(v))
                    
            elif k == "skills.name":
                if isinstance(v, dict) and "$all" in v:
                    for skill in v["$all"]:
                        where_clauses.append("EXISTS (SELECT 1 FROM json_each(json_extract(doc, '$.skills')) WHERE lower(json_extract(value, '$.name')) = ?)")
                        params.append(str(skill).lower())
                elif isinstance(v, dict) and "$regex" in v:
                    term = v["$regex"]
                    where_clauses.append("EXISTS (SELECT 1 FROM json_each(json_extract(doc, '$.skills')) WHERE json_extract(value, '$.name') LIKE ?)")
                    params.append(f"%{term}%")
                else:
                    where_clauses.append("EXISTS (SELECT 1 FROM json_each(json_extract(doc, '$.skills')) WHERE lower(json_extract(value, '$.name')) = ?)")
                    params.append(str(v).lower())
                    
            else:
                json_path = f"$.{k}"
                if isinstance(v, dict):
                    if "$regex" in v:
                        term = v["$regex"]
                        where_clauses.append(f"json_extract(doc, '{json_path}') LIKE ?")
                        params.append(f"%{term}%")
                    elif "$ne" in v:
                        where_clauses.append(f"json_extract(doc, '{json_path}') != ?")
                        params.append(v["$ne"])
                else:
                    where_clauses.append(f"json_extract(doc, '{json_path}') = ?")
                    params.append(v)
                    
        return " AND ".join(where_clauses) if where_clauses else "", params

    @classmethod
    def _find_candidates_sql(cls, query=None, limit=100, skip=0, sort=None):
        sql_cond, params = cls._build_candidates_sql(query)
        if sql_cond:
            sql = f"SELECT doc FROM candidates WHERE {sql_cond}"
        else:
            sql = "SELECT doc FROM candidates"
            
        if sort:
            sort_clauses = []
            for field, order in sort:
                direction = "DESC" if order == -1 else "ASC"
                sort_clauses.append(f"json_extract(doc, '$.{field}') {direction}")
            sql += " ORDER BY " + ", ".join(sort_clauses)
            
        sql += " LIMIT ? OFFSET ?"
        params.extend([limit, skip])
        
        logger.info(f"Executing SQL: {sql} with params: {params}")
        results = []
        with cls._get_conn() as conn:
            cls._init_table(conn, "candidates")
            cursor = conn.execute(sql, params)
            rows = cursor.fetchall()
            
        for row in rows:
            try:
                results.append(json.loads(row["doc"]))
            except Exception:
                continue
        return results

    @classmethod
    def _count_candidates_sql(cls, query=None):
        sql_cond, params = cls._build_candidates_sql(query)
        if sql_cond:
            sql = f"SELECT COUNT(*) FROM candidates WHERE {sql_cond}"
        else:
            sql = "SELECT COUNT(*) FROM candidates"
            
        logger.info(f"Executing count SQL: {sql} with params: {params}")
        with cls._get_conn() as conn:
            cls._init_table(conn, "candidates")
            cursor = conn.execute(sql, params)
            count = cursor.fetchone()[0]
        return count

class SQLiteCollectionFallback:
    def __init__(self, collection_name):
        self.collection_name = collection_name

    _cache = {}

    @classmethod
    def clear_cache(cls):
        cls._cache.clear()

    def count_documents(self, query):
        if self.collection_name == "candidates":
            return SQLiteFallbackService._count_candidates_sql(query)
        return len(SQLiteFallbackService.find_all(self.collection_name, query, limit=1000000))

    def delete_one(self, query):
        if self.collection_name == "candidates":
            MongoDBService.invalidate_candidates_cache()
        SQLiteCollectionFallback.clear_cache()
        return SQLiteFallbackService.delete_one(self.collection_name, query)

    def delete_many(self, query):
        if self.collection_name == "candidates":
            MongoDBService.invalidate_candidates_cache()
        SQLiteCollectionFallback.clear_cache()
        return SQLiteFallbackService.delete_many(self.collection_name, query)

    def insert_one(self, document):
        if self.collection_name == "candidates":
            MongoDBService.invalidate_candidates_cache()
        SQLiteCollectionFallback.clear_cache()
        return SQLiteFallbackService.insert_one(self.collection_name, document)

    def insert_many(self, documents):
        if self.collection_name == "candidates":
            MongoDBService.invalidate_candidates_cache()
        SQLiteCollectionFallback.clear_cache()
        return SQLiteFallbackService.insert_many(self.collection_name, documents)

    def update_one(self, query, update_data, upsert=True):
        if self.collection_name == "candidates":
            MongoDBService.invalidate_candidates_cache()
        SQLiteCollectionFallback.clear_cache()
        return SQLiteFallbackService.update_one(self.collection_name, query, update_data)

    def update_many(self, query, update_data, upsert=True):
        if self.collection_name == "candidates":
            MongoDBService.invalidate_candidates_cache()
        SQLiteCollectionFallback.clear_cache()
        docs = SQLiteFallbackService.find_all(self.collection_name, query, limit=100000)
        if not docs:
            if upsert:
                doc = {}
                if isinstance(query, dict):
                    for k, v in query.items():
                        if not k.startswith("$"):
                            doc[k] = v
                if "$set" in update_data:
                    doc.update(update_data["$set"])
                else:
                    doc.update(update_data)
                SQLiteFallbackService.insert_one(self.collection_name, doc)
                return True
            return False
        for doc in docs:
            doc_query = {"_id": doc["_id"]}
            SQLiteFallbackService.update_one(self.collection_name, doc_query, update_data)
        return True

    def replace_one(self, query, replacement, upsert=True):
        if self.collection_name == "candidates":
            MongoDBService.invalidate_candidates_cache()
        SQLiteCollectionFallback.clear_cache()
        doc = SQLiteFallbackService.find_one(self.collection_name, query)
        if not doc:
            if upsert:
                SQLiteFallbackService.insert_one(self.collection_name, replacement)
                return True
            return False
        rep = dict(replacement)
        rep["_id"] = doc["_id"]
        SQLiteFallbackService.insert_one(self.collection_name, rep)
        return True

    def bulk_write(self, requests):
        if self.collection_name == "candidates":
            MongoDBService.invalidate_candidates_cache()
        SQLiteCollectionFallback.clear_cache()
        for req in requests:
            op_name = req.__class__.__name__
            if op_name == "InsertOne":
                SQLiteFallbackService.insert_one(self.collection_name, req._doc)
            elif op_name == "UpdateOne":
                SQLiteFallbackService.update_one(self.collection_name, req._filter, req._doc)
            elif op_name == "DeleteOne":
                SQLiteFallbackService.delete_one(self.collection_name, req._filter)
            elif op_name == "DeleteMany":
                SQLiteFallbackService.delete_many(self.collection_name, req._filter)
            elif op_name == "ReplaceOne":
                self.replace_one(req._filter, req._doc)
            elif isinstance(req, dict):
                for op, val in req.items():
                    if op == "insert_one":
                        SQLiteFallbackService.insert_one(self.collection_name, val)
                    elif op == "update_one":
                        SQLiteFallbackService.update_one(self.collection_name, val.get("filter"), val.get("update"))
                    elif op == "delete_one":
                        SQLiteFallbackService.delete_one(self.collection_name, val)
        return True

    def aggregate(self, pipeline):
        import json
        try:
            cache_key = (self.collection_name, json.dumps(pipeline, sort_keys=True))
        except Exception:
            cache_key = None

        if cache_key and cache_key in SQLiteCollectionFallback._cache:
            return SQLiteCollectionFallback._cache[cache_key]

        # SQLite optimizations for candidate analytics aggregations
        if self.collection_name == "candidates":
            # 1. Skills aggregation
            if any("$unwind" in stage and stage["$unwind"] == "$skills" for stage in pipeline):
                has_honeypot_filter = any("$match" in stage and stage["$match"].get("is_honeypot") == {"$ne": True} for stage in pipeline)
                where_clause = "WHERE json_extract(doc, '$.is_honeypot') IS NOT 1" if has_honeypot_filter else ""
                sql = f"""
                    SELECT json_extract(value, '$.name') as skill_name, COUNT(*) as count 
                    FROM candidates, json_each(json_extract(doc, '$.skills'))
                    {where_clause}
                    GROUP BY skill_name
                    ORDER BY count DESC
                    LIMIT 10
                """
                with SQLiteFallbackService._get_conn() as conn:
                    cursor = conn.execute(sql)
                    rows = cursor.fetchall()
                res = [{"_id": r[0], "count": r[1]} for r in rows]
                if cache_key:
                    SQLiteCollectionFallback._cache[cache_key] = res
                return res

            # 2. Years of Experience aggregation
            if any("$bucket" in stage and stage["$bucket"].get("groupBy") == "$profile.years_of_experience" for stage in pipeline):
                bucket_stage = next(stage["$bucket"] for stage in pipeline if "$bucket" in stage)
                boundaries = bucket_stage["boundaries"]
                default_val = bucket_stage.get("default", "Other")
                has_honeypot_filter = any("$match" in stage and stage["$match"].get("is_honeypot") == {"$ne": True} for stage in pipeline)
                where_clause = "WHERE json_extract(doc, '$.is_honeypot') IS NOT 1" if has_honeypot_filter else ""
                
                case_clauses = []
                for i in range(len(boundaries) - 1):
                    case_clauses.append(f"WHEN exp >= {boundaries[i]} AND exp < {boundaries[i+1]} THEN {boundaries[i]}")
                case_clauses.append(f"ELSE '{default_val}'")
                case_sql = "CASE " + " ".join(case_clauses) + " END"
                
                sql = f"""
                    SELECT 
                        {case_sql} as bucket_id,
                        COUNT(*) as count
                    FROM (
                        SELECT CAST(json_extract(doc, '$.profile.years_of_experience') AS REAL) as exp
                        FROM candidates
                        {where_clause}
                    )
                    GROUP BY bucket_id
                """
                with SQLiteFallbackService._get_conn() as conn:
                    cursor = conn.execute(sql)
                    rows = cursor.fetchall()
                
                res = []
                for r in rows:
                    b_id = r[0]
                    try:
                        if b_id != default_val:
                            b_id = int(b_id)
                    except ValueError:
                        pass
                    res.append({"_id": b_id, "count": r[1]})
                if cache_key:
                    SQLiteCollectionFallback._cache[cache_key] = res
                return res

        docs = SQLiteFallbackService.find_all(self.collection_name, limit=1000000)
        current_data = docs

        for stage in pipeline:
            if "$match" in stage:
                match_query = stage["$match"]
                current_data = [d for d in current_data if SQLiteFallbackService._match_query(d, match_query)]
            elif "$unwind" in stage:
                path = stage["$unwind"]
                if path.startswith("$"):
                    path = path[1:]
                unwound = []
                for d in current_data:
                    val = d.get(path, [])
                    if isinstance(val, list):
                        for item in val:
                            new_doc = d.copy()
                            new_doc[path] = item
                            unwound.append(new_doc)
                    else:
                        unwound.append(d)
                current_data = unwound
            elif "$group" in stage:
                group_conf = stage["$group"]
                group_id_expr = group_conf["_id"]
                field_path = group_id_expr
                if isinstance(field_path, str) and field_path.startswith("$"):
                    field_path = field_path[1:]
                
                groups = {}
                for d in current_data:
                    parts = field_path.split(".")
                    val = d
                    for part in parts:
                        if isinstance(val, dict):
                            val = val.get(part)
                        else:
                            val = None
                            break
                    
                    key = val
                    if key not in groups:
                        groups[key] = {"_id": key}
                        for k, v in group_conf.items():
                            if k != "_id":
                                if "$sum" in v:
                                    groups[key][k] = 0
                    
                    for k, v in group_conf.items():
                        if k != "_id":
                            if "$sum" in v:
                                val_to_add = v["$sum"]
                                if isinstance(val_to_add, int):
                                    groups[key][k] += val_to_add
                                elif isinstance(val_to_add, str) and val_to_add.startswith("$"):
                                    f_path = val_to_add[1:]
                                    f_parts = f_path.split(".")
                                    f_val = d
                                    for fp in f_parts:
                                        if isinstance(f_val, dict):
                                            f_val = f_val.get(fp)
                                        else:
                                            f_val = 0
                                            break
                                    groups[key][k] += (f_val or 0)
                current_data = list(groups.values())
            elif "$sort" in stage:
                sort_conf = stage["$sort"]
                for field, order in reversed(list(sort_conf.items())):
                    reverse = (order == -1)
                    current_data.sort(key=lambda x: x.get(field) or 0, reverse=reverse)
            elif "$limit" in stage:
                limit_val = stage["$limit"]
                current_data = current_data[:limit_val]
            elif "$bucket" in stage:
                bucket_conf = stage["$bucket"]
                group_by_expr = bucket_conf["groupBy"]
                boundaries = bucket_conf["boundaries"]
                default_val = bucket_conf.get("default", "Other")
                
                field_path = group_by_expr
                if isinstance(field_path, str) and field_path.startswith("$"):
                    field_path = field_path[1:]
                
                buckets = {}
                for boundary in boundaries:
                    buckets[boundary] = {
                        "_id": boundary,
                        "count": 0
                    }
                if default_val is not None:
                    buckets[default_val] = {
                        "_id": default_val,
                        "count": 0
                    }
                
                for d in current_data:
                    parts = field_path.split(".")
                    val = d
                    for part in parts:
                        if isinstance(val, dict):
                            val = val.get(part)
                        else:
                            val = None
                            break
                    
                    if val is None:
                        bucket_id = default_val
                    else:
                        bucket_id = default_val
                        for i in range(len(boundaries) - 1):
                            if boundaries[i] <= val < boundaries[i+1]:
                                bucket_id = boundaries[i]
                                break
                    
                    if bucket_id not in buckets:
                        buckets[bucket_id] = {"_id": bucket_id, "count": 0}
                    buckets[bucket_id]["count"] += 1
                
                current_data = [b for b in buckets.values() if b["count"] > 0]
        return current_data


class MongoCollectionWrapper:
    def __init__(self, collection, collection_name):
        self._collection = collection
        self._collection_name = collection_name

    def __getattr__(self, name):
        attr = getattr(self._collection, name)
        if name in ("insert_one", "insert_many", "update_one", "update_many", "delete_one", "delete_many", "replace_one", "bulk_write"):
            def wrapper(*args, **kwargs):
                if self._collection_name == "candidates":
                    MongoDBService.invalidate_candidates_cache()
                return attr(*args, **kwargs)
            return wrapper
        return attr

    def aggregate(self, pipeline):
        return self._collection.aggregate(pipeline)



class MongoDBService:
    _client = None
    _db = None
    _fallback_enabled = USE_FALLBACK

    @classmethod
    def _use_fallback(cls):
        return cls._fallback_enabled

    @classmethod
    def _enable_fallback(cls, reason):
        cls._fallback_enabled = True
        cls._client = None
        cls._db = None
        logger.warning("Using local SQLite fallback database. Reason: %s", reason)

    @classmethod
    def get_client(cls):
        if cls._use_fallback():
            return None
        if cls._client is None:
            if not MONGODB_URI:
                raise ValueError("MONGODB_URI is not set in the environment or .env file.")
            try:
                cls._client = MongoClient(MONGODB_URI, serverSelectionTimeoutMS=5000)
                cls._client.admin.command('ping')
                logger.info("Successfully connected to MongoDB Atlas!")
                cls.ensure_indexes()
            except (ConfigurationError, ConnectionFailure, ServerSelectionTimeoutError) as e:
                cls._enable_fallback(e)
                return None
        return cls._client

    @classmethod
    def ensure_indexes(cls):
        if cls._use_fallback():
            return
        try:
            db = cls.get_db()
            if db is not None:
                candidates_col = db["candidates"]
                candidates_col.create_index("candidate_id", unique=True)
                candidates_col.create_index("is_honeypot")
                candidates_col.create_index("skills.name")
                candidates_col.create_index("profile.current_title")
                candidates_col.create_index("profile.years_of_experience")
                candidates_col.create_index("redrob_signals.preferred_work_mode")
                candidates_col.create_index("profile.location")
                
                db["rankings"].create_index("job_id")
                db["job_matching_status"].create_index("job_id")
                logger.info("MongoDB Atlas indexes ensured successfully.")
        except Exception as e:
            logger.error(f"Failed to ensure MongoDB indexes: {e}")

    @classmethod
    def invalidate_candidates_cache(cls):
        backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        cache_paths = [
            os.path.join(backend_dir, "data", "analytics_static_cache_with_hp.json"),
            os.path.join(backend_dir, "data", "analytics_static_cache_no_hp.json")
        ]
        for path in cache_paths:
            if os.path.exists(path):
                try:
                    os.remove(path)
                    logger.info(f"Invalidated candidates static cache: {path}")
                except Exception as e:
                    logger.error(f"Failed to invalidate cache file {path}: {e}")

    @classmethod
    def get_db(cls):
        if cls._use_fallback():
            return None
        if cls._db is None:
            client = cls.get_client()
            if client is None:
                return None
            cls._db = client[DB_NAME]
        return cls._db

    @classmethod
    def get_collection(cls, collection_name):
        if cls._use_fallback():
            return SQLiteCollectionFallback(collection_name)
        db = cls.get_db()
        if db is None:
            return SQLiteCollectionFallback(collection_name)
        return MongoCollectionWrapper(db[collection_name], collection_name)

    @classmethod
    def insert_one(cls, collection_name, document):
        if collection_name == "candidates":
            cls.invalidate_candidates_cache()
        if cls._use_fallback():
            return SQLiteFallbackService.insert_one(collection_name, document)
        try:
            col = cls.get_collection(collection_name)
            if isinstance(col, SQLiteCollectionFallback):
                return SQLiteFallbackService.insert_one(collection_name, document)
            result = col.insert_one(document)
            return str(result.inserted_id)
        except Exception as e:
            logger.error(f"Error inserting document into {collection_name}: {e}")
            return None

    @classmethod
    def insert_many(cls, collection_name, documents):
        if collection_name == "candidates":
            cls.invalidate_candidates_cache()
        if cls._use_fallback():
            return SQLiteFallbackService.insert_many(collection_name, documents)
        try:
            col = cls.get_collection(collection_name)
            if isinstance(col, SQLiteCollectionFallback):
                return SQLiteFallbackService.insert_many(collection_name, documents)
            result = col.insert_many(documents)
            return [str(i) for i in result.inserted_ids]
        except Exception as e:
            logger.error(f"Error inserting multiple documents into {collection_name}: {e}")
            return []

    @classmethod
    def find_one(cls, collection_name, query):
        if cls._use_fallback():
            return SQLiteFallbackService.find_one(collection_name, query)
        try:
            col = cls.get_collection(collection_name)
            if isinstance(col, SQLiteCollectionFallback):
                return SQLiteFallbackService.find_one(collection_name, query)
            return col.find_one(query)
        except Exception as e:
            logger.error(f"Error finding document in {collection_name}: {e}")
            return None

    @classmethod
    def find_all(cls, collection_name, query=None, limit=100, skip=0, sort=None):
        if cls._use_fallback():
            return SQLiteFallbackService.find_all(collection_name, query, limit, skip, sort)
        if query is None:
            query = {}
        try:
            col = cls.get_collection(collection_name)
            if isinstance(col, SQLiteCollectionFallback):
                return SQLiteFallbackService.find_all(collection_name, query, limit, skip, sort)
            cursor = col.find(query).skip(skip).limit(limit)
            if sort:
                cursor = cursor.sort(sort)
            return list(cursor)
        except Exception as e:
            logger.error(f"Error finding documents in {collection_name}: {e}")
            return []

    @classmethod
    def update_one(cls, collection_name, query, update_data):
        if collection_name == "candidates":
            cls.invalidate_candidates_cache()
        if cls._use_fallback():
            return SQLiteFallbackService.update_one(collection_name, query, update_data)
        try:
            col = cls.get_collection(collection_name)
            if isinstance(col, SQLiteCollectionFallback):
                return SQLiteFallbackService.update_one(collection_name, query, update_data)
            result = col.update_one(query, {"$set": update_data}, upsert=True)
            return result.modified_count or result.upserted_id is not None
        except Exception as e:
            logger.error(f"Error updating document in {collection_name}: {e}")
            return False

    @classmethod
    def delete_one(cls, collection_name, query):
        if collection_name == "candidates":
            cls.invalidate_candidates_cache()
        if cls._use_fallback():
            return SQLiteFallbackService.delete_one(collection_name, query)
        try:
            col = cls.get_collection(collection_name)
            if isinstance(col, SQLiteCollectionFallback):
                return SQLiteFallbackService.delete_one(collection_name, query)
            result = col.delete_one(query)
            return result.deleted_count > 0
        except Exception as e:
            logger.error(f"Error deleting document from {collection_name}: {e}")
            return False
