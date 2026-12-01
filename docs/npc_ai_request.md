# Advanced NPC intelligence (the owner's brief, 2026-12-01, saved verbatim; to do after the four steps of todo.md)

Owner's note with it: "save this prompt to do after you finish, just make sure this will not hurt the performance".

## Task: Build an Advanced NPC Intelligence System

I want to make NPCs in my GTA-inspired game behave like intelligent, believable people, inspired by modern open-world games such as GTA 6.
First, inspect the existing project thoroughly. Understand our current NPC architecture, implemented features, previous optimizations and TV performance constraints. Research the best technologies and approaches before proposing or implementing changes.

### 1. Two NPC categories

Ambient NPCs (temporary):

* Street pedestrians, strangers and most shop/club customers.
* Have individual personalities, needs, goals and autonomous activities.
* Can perceive, think, interact, socialize, talk and react intelligently.
* Remember recent encounters and conversations while spawned.
* Do not require permanent identities or long-term personal memories.
* Their individual state can be discarded when despawned.

Persistent NPCs:

* Mission characters, important shopkeepers, club owners, employees and recurring characters.
* Have stable identities, persistent memories, relationships, motivations and evolving behaviour.
* Remember previous encounters and conversations across sessions.

Both categories MUST share the same core intelligence engine. Temporary NPCs must NOT have reduced intelligence simply because they are temporary.

### 2. Intelligence requirements

NPCs should have:

* Individual personalities: courage, aggression, intelligence, sociability, curiosity and loyalty.
* Perception: vision, hearing, threat recognition and environmental awareness.
* Autonomous goals and daily activities.
* Intelligent decision-making based on personality and circumstances.
* Context-aware conversations with players and other NPCs.
* Social interactions: friendships, arguments, cooperation, helping and conflicts.
* Short-term memory for temporary NPCs and persistent memory for important characters.
* Realistic reactions to crimes, accidents, weapons, threats and unusual situations.

NPCs should behave independently, not simply walk around waiting for the player to trigger scripted events.

### 3. Performance and technology research

Our primary target is Samsung QLED 2025, Tizen OS 10, running a JavaScript-based game with strict CPU and memory constraints.
Research the best architecture for our existing implementation, comparing approaches such as:

* Utility AI.
* State machines and behaviour trees.
* GOAP.
* Event-driven perception.
* Spatial indexing.
* Efficient memory and social simulation.
* Optional LLM integration for complex conversations and important characters.

Do not blindly introduce frameworks or combine technologies unnecessarily.
Prefer lightweight local AI for immediate decisions, reactions and behaviour. LLMs should be optional and must never block gameplay.
Optimize for 60 FPS, low memory usage, minimal garbage collection and efficient simulation of spawned NPCs.

### 4. Implementation requirements

* Reuse existing systems, assets, animations and architecture.
* Do not rewrite stable graphics, rendering or gameplay systems.
* Avoid duplicate functionality.
* Simulate detailed intelligence only for relevant spawned NPCs.
* Make the architecture modular and extensible.
* Test performance on the actual TV.

### 5. Expected result

NPCs should feel like independent people living in the game world.
Examples:

* Pedestrians have different reactions to the same robbery.
* Strangers can initiate and participate in conversations.
* NPCs remember recent interactions while active.
* Shopkeepers, customers and security react independently to incidents.
* Mission characters remember the player and previous events.
* NPCs socialize and interact without player intervention.
* Police investigate crimes using information from witnesses.

First audit the repository, research the best solution for our existing implementation and TV hardware, and present your recommended architecture. Then implement incrementally without breaking existing functionality.
