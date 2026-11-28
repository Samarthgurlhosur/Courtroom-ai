import asyncio
import time
import httpx

BASE_URL = "http://127.0.0.1:8000"

async def test_cases_list():
    async with httpx.AsyncClient(timeout=10.0) as client:
        # First call (populates cache)
        t0 = time.perf_counter()
        r1 = await client.get(f"{BASE_URL}/api/cases")
        t1 = time.perf_counter()
        dur1 = (t1 - t0) * 1000

        # Repeated calls (cache hit)
        timings = []
        for _ in range(5):
            t_start = time.perf_counter()
            r = await client.get(f"{BASE_URL}/api/cases")
            t_end = time.perf_counter()
            timings.append((t_end - t_start) * 1000)

        avg_cached = sum(timings) / len(timings)
        print(f"GET /api/cases - 1st call: {dur1:.2f}ms | 5 cached calls avg: {avg_cached:.2f}ms (min: {min(timings):.2f}ms)")
        assert r1.status_code == 200

async def test_search_benchmark():
    query = "Divorce and child custody in India."
    payload = {"query": query, "limit": 3}
    async with httpx.AsyncClient(timeout=30.0) as client:
        print("\nTesting POST /api/search...")
        # 1. Uncached / first search
        t0 = time.perf_counter()
        r1 = await client.post(f"{BASE_URL}/api/search", json=payload)
        t1 = time.perf_counter()
        uncached_dur = (t1 - t0) * 1000
        cases_list = r1.json().get('cases', [])
        print(f"POST /api/search (Uncached): {uncached_dur:.2f}ms | status: {r1.status_code} | results count: {len(cases_list)}")

        # 2. 10 repeated searches of the exact same query
        cached_timings = []
        for i in range(10):
            t_start = time.perf_counter()
            r = await client.post(f"{BASE_URL}/api/search", json=payload)
            t_end = time.perf_counter()
            cached_timings.append((t_end - t_start) * 1000)

        avg_cached = sum(cached_timings) / len(cached_timings)
        print(f"POST /api/search (10 repeated searches): avg: {avg_cached:.2f}ms | min: {min(cached_timings):.2f}ms | max: {max(cached_timings):.2f}ms")

async def test_concurrent_search_deduplication():
    query = "Section 122 Transfer of Property Act gift deed dispute"
    payload = {"query": query, "limit": 3}
    print(f"\nTesting concurrent deduplication on '{query}'...")
    async with httpx.AsyncClient(timeout=30.0) as client:
        t0 = time.perf_counter()
        # Fire 3 identical requests simultaneously
        reqs = [client.post(f"{BASE_URL}/api/search", json=payload) for _ in range(3)]
        responses = await asyncio.gather(*reqs)
        total_time = (time.perf_counter() - t0) * 1000
        print(f"3 identical concurrent searches completed in {total_time:.2f}ms total")
        for idx, r in enumerate(responses):
            print(f"  Response {idx+1}: status={r.status_code}, count={len(r.json().get('cases', []))}")

async def test_case_list_during_search():
    query = "Supreme Court on Article 21 right to privacy"
    payload = {"query": query, "limit": 3}
    print("\nTesting GET /api/cases responsiveness while search is running...")
    async with httpx.AsyncClient(timeout=30.0) as client:
        # Start search in background
        search_task = asyncio.create_task(client.post(f"{BASE_URL}/api/search", json=payload))
        await asyncio.sleep(0.2)  # Wait for search to be in-flight
        t0 = time.perf_counter()
        cases_res = await client.get(f"{BASE_URL}/api/cases")
        cases_dur = (time.perf_counter() - t0) * 1000
        print(f"GET /api/cases while search in flight responded in: {cases_dur:.2f}ms (status={cases_res.status_code})")
        search_res = await search_task
        print(f"Background search completed with status={search_res.status_code}")

async def test_custom_case_interpret():
    prompt = "A tenant stopped paying rent for 6 months claiming building maintenance defects in Bangalore."
    payload = {"description": prompt, "preferred_side": "defense"}
    print("\nTesting POST /api/custom-cases/interpret...")
    async with httpx.AsyncClient(timeout=30.0) as client:
        t0 = time.perf_counter()
        r1 = await client.post(f"{BASE_URL}/api/custom-cases/interpret", json=payload)
        t1 = time.perf_counter()
        first_dur = (t1 - t0) * 1000
        print(f"POST /api/custom-cases/interpret 1st call: {first_dur:.2f}ms | status: {r1.status_code}")

        # Repeated call should hit cache
        t0_cached = time.perf_counter()
        r2 = await client.post(f"{BASE_URL}/api/custom-cases/interpret", json=payload)
        t1_cached = time.perf_counter()
        cached_dur = (t1_cached - t0_cached) * 1000
        print(f"POST /api/custom-cases/interpret repeated call: {cached_dur:.2f}ms | status: {r2.status_code}")

async def main():
    print("=== NYAYA AI POST-OPTIMIZATION BENCHMARK ===")
    await test_cases_list()
    await test_search_benchmark()
    await test_concurrent_search_deduplication()
    await test_case_list_during_search()
    await test_custom_case_interpret()
    print("\n=== BENCHMARK COMPLETED ===")

if __name__ == "__main__":
    asyncio.run(main())
