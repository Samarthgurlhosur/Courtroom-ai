import asyncio
import os
from dotenv import load_dotenv

load_dotenv()
from app.engine.legal_research import LegalResearchEngine

async def run_live_test():
    prompt = "A high-stakes corporate trade secret and code theft dispute involving a former lead robotics engineer accused of copying autonomous driving neural weights before joining a rival firm."
    print("=== LIVE LEGAL RESEARCH & GROUNDING INTEGRATION TEST ===")
    print(f"Prompt: {prompt}")

    # 1. Analyze prompt
    analysis = LegalResearchEngine.analyze_prompt(prompt)
    print(f"Domain Identified: {analysis['domain']} ({analysis['category']})")
    print(f"Location: {analysis['location']}")

    # 2. Generate targeted queries
    queries = LegalResearchEngine.generate_retrieval_queries(analysis)
    print(f"Generated {len(queries)} Targeted Queries:")
    for q in queries:
        print(f"  - {q}")

    # 3. Execute live retrieval
    print("\nExecuting live retrieval...")
    result = await LegalResearchEngine.execute_live_retrieval(analysis, queries)
    print(f"Research Status: {result['status']}")
    print(f"Is Live: {result['is_live']}")
    print(f"Total Sources Consulted: {len(result['citations'])}")

    print("\nCitations Extracted:")
    for c in result['citations'][:4]:
        print(f"  [{c.id}] {c.title}")
        print(f"        URL: {c.url}")
        print(f"        Publisher: {c.publisher}")
        print(f"        Proposition: {c.legal_proposition}")

    # 4. Process chunks and build FAISS index
    chunks = LegalResearchEngine.process_and_chunk_documents(result['citations'])
    print(f"\nProcessed {len(chunks)} text chunks.")
    vector_index = LegalResearchEngine.build_vector_index(chunks)
    print(f"FAISS Vector Index Built successfully with {vector_index.index.ntotal} vectors.")

    # 5. Semantic Vector Search
    search_q = "What are the rules regarding Section 65B electronic evidence hash certificate?"
    hits = vector_index.search(search_q, top_k=2)
    print(f"\nSemantic Vector Retrieval for query: '{search_q}'")
    for hit in hits:
        print(f"  -> Score: {hit['similarity_score']:.4f} | Source: {hit['title']}")

    print("\n=== LIVE INTEGRATION TEST COMPLETE: SUCCESS ===")

if __name__ == "__main__":
    asyncio.run(run_live_test())
