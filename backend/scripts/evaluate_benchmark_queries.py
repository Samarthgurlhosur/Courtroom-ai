import asyncio
import json
from app.engine.legal_case_search import LegalCaseSearchService

BENCHMARK_QUERIES = [
    "Divorce and child custody in India.",
    "Supreme Court custody precedents.",
    "Karnataka High Court gift deed dispute.",
    "Cybercrime unauthorized access.",
    "Shayara Bano v Union of India",
]

async def main():
    service = LegalCaseSearchService()
    results_summary = []

    for query in BENCHMARK_QUERIES:
        print(f"\n=======================================================")
        print(f"EVALUATING QUERY: '{query}'")
        print(f"=======================================================")
        
        candidates = await service.search_real_cases(prompt_or_query=query, limit=3)
        query_data = {
            "query": query,
            "total_found": len(candidates),
            "candidates": []
        }
        
        for idx, c in enumerate(candidates, 1):
            print(f"\n[{idx}] {c.case_title}")
            print(f"    Court: {c.court}")
            print(f"    Citation: {c.citation}")
            print(f"    Date: {c.judgment_date}")
            print(f"    Relevance: {c.relevance_tier} ({c.relevance_score:.3f})")
            print(f"    Source Origin: {c.source_origin}")
            print(f"    Kanoon URL: {c.url}")
            print(f"    Issues: {', '.join(c.legal_issues[:3]) if c.legal_issues else 'None'}")
            print(f"    Summary: {c.summary[:130]}...")
            print(f"    AI Explanation: {c.ai_explanation[:130]}..." if c.ai_explanation else "    AI Explanation: None")
            
            query_data["candidates"].append({
                "rank": idx,
                "case_title": c.case_title,
                "court": c.court,
                "citation": c.citation,
                "date": c.judgment_date,
                "relevance_tier": c.relevance_tier,
                "relevance_score": c.relevance_score,
                "source_origin": c.source_origin,
                "url": c.url,
                "legal_issues": c.legal_issues,
                "summary_preview": c.summary[:180] if c.summary else "",
                "ai_explanation": c.ai_explanation
            })
            
        results_summary.append(query_data)

    with open("benchmark_results.json", "w") as f:
        json.dump(results_summary, f, indent=2)
    print("\nBenchmark results saved to benchmark_results.json")

if __name__ == "__main__":
    asyncio.run(main())
