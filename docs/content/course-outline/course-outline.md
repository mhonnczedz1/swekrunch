# Course outline

Part of **Content**. The v1 syllabus, and the process for writing and checking lessons. The exact unit and lesson lists below are **my call** and can be changed. Each unit has 3 to 5 lessons of 12 to 15 minutes, plus original practice problems. Each lesson also has a question pool of at least 15 quiz questions (multiple choice, true or false, or matching; see `content-format`), so v1 needs well over 1,000 questions. Pools are written and fact-checked with their lesson.

## Syllabus

### 1. Data Structures (Week 1)

| Unit | Lessons (draft) |
| --- | --- |
| Arrays and Strings | indexes and memory; reading, inserting, deleting; growing arrays; strings as arrays |
| Big-O | what it measures; the common classes; best, average, worst; space and amortized cost |
| Hash Maps | how hashing works; collisions and load factor (the reference lesson); sets, counting, grouping |
| Linked Lists, Stacks, and Queues | nodes and pointers; stacks; queues and deques (added because several patterns need it) |
| Trees | vocabulary; binary trees and traversals; binary search trees; balanced trees and tries in brief |
| Heaps | priority queues; push and pop; heaps for top K |
| Graphs (course landmark) | representing graphs; breadth-first search; depth-first search; directed, weighted, and cycles |

### 2. Core Patterns (Week 2)

The 15 patterns, grouped into units: two pointers, fast and slow pointers, sliding window; prefix sums, merge intervals, binary search; monotonic stack, linked list reversal; tree BFS, tree DFS; top K, two heaps; backtracking, topological sort; dynamic programming. Each pattern lesson ends with "how to spot it," a rule of thumb that goes to the cheat sheet.

### 3. System Design Fundamentals (Week 3)

| Unit | Lessons (draft) |
| --- | --- |
| How a request travels | clients and servers, latency and throughput, availability (the SRE background makes this a fast unit) |
| API design | REST resources and verbs, pagination, idempotency keys, versioning, when to use gRPC, GraphQL, WebSockets, or server-sent events |
| Storing data | SQL and NoSQL, indexes, object storage and blobs |
| Caching and CDNs | where caches sit, eviction, invalidation, CDNs and edge caching |
| Load balancing and rate limiting | load balancers, horizontal scaling, rate limiting algorithms |
| Search | inverted indexes, ranking basics, running a search engine next to the main database |
| Observability | logs, metrics, and traces; SLIs and SLOs; alerting on symptoms |

### 4. Distributed Systems (Week 3)

| Unit | Lessons (draft) |
| --- | --- |
| Replication | leader and followers, multi-leader, quorums, replication lag |
| Partitioning | sharding schemes, hot partitions, consistent hashing |
| Consistency | consistency versus availability (CAP and PACELC), consistency models, transactions and isolation, MVCC |
| Storage engines | B-trees versus LSM trees, write and read amplification, compaction |
| Messaging and streams | queues, pub and sub, stream processing, delivery guarantees and exactly-once |
| Consensus | leader election, Raft, split-brain and fencing, Byzantine faults in brief |
| Resilience | timeouts, retries with backoff and jitter, circuit breakers, bulkheads, idempotency, graceful degradation, common failure modes |

### 5. System Design Interviews (Week 3)

| Unit | Lessons (draft) |
| --- | --- |
| The interview framework | one lesson per step: requirements, non-functional requirements, estimates, entities, API, data flow, high-level design, deep dives |
| Designs | URL shortener, social news feed, chat, rate limiter, payment system, and the AI design: a document Q&A bot (chunking, embeddings, vector search, the LLM API, evaluation and cost) |
| Production incidents | debugging and scaling scenarios run as incident drills: a slow query, a cache stampede, a hot partition, a memory leak, a cascading failure, a bad deploy |

Each design runs as a guided practice mock (see `mock-interviews/system-design-mock`), and each incident as an incident drill (see `mock-interviews/incident-drills`). The user's plan also says to practice explaining designs out loud, which the explain-it-out-loud recorder covers.

### 6. Behavioral (Weeks 2 to 4)

STAR; building a story bank (conflict, failure, leading without authority, ambiguity, impact, and "why I'm moving from SRE to software engineering"); delivery and the 2 to 3 minute target; common questions and follow-ups.

### 7. Interview Readiness (Week 4)

How coding interviews run, and the coding framework; coding mocks; timed system design mocks; refining stories; researching a company (with the checklist).

## Beyond the interview path (the user's decision)

These are standalone courses, outside the "Interview ready" path. They can be grouped into a second learning path later.

### AI Engineering (Milestone 6, right after v1)

| Unit | Lessons (draft) |
| --- | --- |
| How LLMs work | tokens, embeddings, context windows, sampling and temperature, why models make things up |
| Prompting | instructions and examples, structured output, prompt patterns and their limits |
| Calling models from code | APIs, streaming, tool use, cost and latency, rate limits and retries |
| RAG fundamentals | chunking, embeddings and vector search, retrieval quality, reranking, citing sources |
| Agents | the tool loop, planning, memory, when not to use an agent |
| Multi-agent design | orchestrator and workers, handoffs, shared state, failure handling |
| Evals | golden sets, graders (code and model), regression testing, evaluating RAG and agents |
| Shipping AI features | guardrails and safety, observability, cost control, privacy |

### DevOps (later)

Linux, Git, CI, Docker, Kubernetes, and cloud infrastructure: shipping software to production.

### Cybersecurity (later)

Security concepts and threat scenarios: authentication and sessions, common web vulnerabilities (SQL injection, XSS, CSRF, SSRF), secrets handling, and threat modeling.

## Authoring process

1. A content agent drafts a unit (lessons, figures, puzzles, examples) from this outline, following `content/README.md`.
2. A separate fact-check agent verifies every claim and every pool question (one right answer, wrong options clearly wrong but believable, the right answer not given away by length or wording, explanations correct) against public sources, fills in `sources`, and runs the examples. It lists anything it changed.
3. The unit is one PR. CI checks the schema, puzzles, and examples.
4. The user reads the unit in the preview deploy and approves it. The user is the learner and is the person least able to catch subtle errors, so step 2 is never skipped.
5. Text is always original. Shared frameworks and well-known ideas are fine, but text, problems, and diagrams from other sites and books are not copied.

## Plan

1. Hash Maps unit (Milestone 1).
2. The rest of Data Structures (Milestone 2).
3. Core Patterns, System Design Fundamentals, Distributed Systems, and System Design Interviews (Milestone 4).
4. Behavioral and Interview Readiness (Milestone 5).
5. AI Engineering (Milestone 6).
6. DevOps and Cybersecurity (later milestones).

## Tracker

- [x] Outline approved by the lead as proxy (2026-12-15); the user can revise it when back
- [x] Hash Maps (written and fact-checked 2026-12-16; awaiting the user's read-through)
- [ ] Arrays and Strings
- [ ] Big-O
- [ ] Linked Lists, Stacks, and Queues
- [ ] Trees
- [ ] Heaps
- [ ] Graphs
- [ ] Core Patterns (7 units)
- [ ] System Design Fundamentals (7 units)
- [ ] Distributed Systems (7 units)
- [ ] System Design Interviews (3 units)
- [ ] Behavioral
- [ ] Interview Readiness
- [ ] AI Engineering (8 units)
- [ ] DevOps
- [ ] Cybersecurity
