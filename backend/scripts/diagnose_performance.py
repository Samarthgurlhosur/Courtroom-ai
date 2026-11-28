import asyncio
import time
import httpx

API_BASE = "http://127.0.0.1:8000/api"

async def test_cases_endpoint():
    async with httpx.AsyncClient(timeout=10.0) as client:
        t0 = time.time()
        res = await client.get(f"{API_BASE}/cases")
        dt = (time.time() - t0) * 1000
        print(f"[GET /api/cases] Status: {res.status_code}, Time: {dt:.1f}ms, Items: {len(res.json())}")
        return dt

async def test_search_endpoint(query: str):
    async with httpx.AsyncClient(timeout=25.0) as client:
        t0 = time.time()
        res = await client.post(f"{API_BASE}/search", json={"query": query, "limit": 3})
        dt = (time.time() - t0) * 1000
        data = res.json()
        print(f"[POST /api/search] Query: '{query[:30]}...', Status: {res.status_code}, Time: {dt:.1f}ms, Count: {data.get('results_count')}")
        return dt

async def test_interpret_endpoint(desc: str):
    async with httpx.AsyncClient(timeout=35.0) as client:
        t0 = time.time()
        res = await client.post(f"{API_BASE}/custom-cases/interpret", json={"description": desc, "preferred_side": "defense"})
        dt = (time.time() - t0) * 1000
        data = res.json()
        print(f"[POST /api/custom-cases/interpret] Status: {res.status_code}, Time: {dt:.1f}ms, Case: {data.get('title')}")
        return dt

async def main():
    print("=== PHASE 1: DIAGNOSTIC PERFORMANCE MEASUREMENTS ===")
    await test_cases_endpoint()
    
    # Test legal search baseline
    q1 = "Divorce and child custody in India."
    await test_search_endpoint(q1)
    
    # Test repeated search of same query (to check if cached)
    await test_search_endpoint(q1)
    
    # Test custom case interpret baseline
    desc = "A disputed gift deed executed in Mysore under alleged undue influence"
    await test_interpret_endpoint(desc)

if __name__ == "__main__":
    asyncio.run(main())
