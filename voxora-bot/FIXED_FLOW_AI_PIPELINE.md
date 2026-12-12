# Fixed Flow AI Execution Pipeline

This document details the architecture, configuration, and flow execution logic of the **AI Execution Pipeline** inside the Fixed Flow chatbot engine of Voxora.

---

## 1. Overview
In a standard Fixed Flow, the conversation progresses sequentially from step to step. However, when the **"Use AI Execution Pipeline"** checkbox is enabled on a `user_input` block, the user's input is intercepted and routed through a series of intelligent AI steps before moving forward.

The pipeline leverages LLMs (via Groq) and Vector Databases (via Qdrant) to semantically understand intent, extract data, query private documents, and construct dynamic responses.

---

## 2. Pipeline Architecture & Modules
When user input is processed under an active AI Pipeline, the engine executes up to three main modules sequentially (configured on the agent's blueprint):

```mermaid
graph TD
    Input[User Input Received] --> CheckPipeline{AI Pipeline Active?}
    CheckPipeline -- No --> SaveVar[Save to Attribute & Go to Next Step]
    CheckPipeline -- Yes --> Classify[1. Intent Classification & Slot Extraction]
    
    Classify --> Matched{Intent Matched?}
    Matched -- Yes --> CheckSlots{All Required Slots Present?}
    CheckSlots -- No --> PromptSlot[Ask Slot Question & Wait]
    CheckSlots -- Yes --> RouteReply[Route to Target Flow or Reply Text]
    
    Matched -- No / Fallback --> CogSearch[2. Cognitive Search - Qdrant]
    CogSearch --> InjectContext[Retrieve & Inject KB Context]
    InjectContext --> LLMPrompt[3. Global Prompt / LLM Response]
    LLMPrompt --> SaveLastResp[Save to last_ai_response & Reply]
```

---

### Module 1: Semantic Intent Classification & Slot Filling
The engine checks if the user's message matches any trained intents:

1. **Intent Matching:**
   * Compiles all training phrases, variations, and base queries for the agent.
   * Performs an exact-match check on variations (if found, suggests that intent to the LLM).
   * Passes the message history and intent definitions to a Groq model (`llama-3.1-8b-instant`) to classify the user's intent.

2. **Slot Extraction:**
   * Extracted parameters (like names, numbers, or dates) are mapped to database variables.
   * **Required Slots:** If a matched intent has required slots that are not present, the bot pauses and asks the designated `promptQuestion` to gather the missing information.
   * **Replies/Routing:** Once slots are verified:
     * **FLOW:** Transitions the chatbot dynamically to another step sequence.
     * **TEXT:** Returns a specific pre-defined response.
     * **DIALOG:** Returns a structured message dialog.

---

### Module 2: Cognitive Search (Qdrant vector matching)
If intent classification does not route the conversation elsewhere, the pipeline runs Cognitive Search to fetch dynamic information:

1. **Query Condensation:**
   * If the search strategy is set to `full_history`, the engine uses Groq to rewrite the entire conversational back-and-forth into a standalone keyword/semantic search query.
2. **Vector Lookup:**
   * Generates a 768-dimension dense vector embedding of the query using the local `@xenova/transformers` (`all-mpnet-base-v2`) model.
   * Queries the **Qdrant** database for the closest semantic documents.
3. **Context Injection:**
   * Matching snippets with similarity scores above the threshold (`0.48` for semantic questions, `0.60` for direct keyword matching) are injected directly into the LLM prompt under `[KNOWLEDGE BASE CONTEXT]`.

---

### Module 3: Prompt Execution & LLM Response
The final stage compiles the custom system prompts and executes the main conversational response:

1. **Variable Interpolation:**
   * Resolves double-curly bracket variables (e.g. `{{user_name}}` or `{{KNOWLEDGE_BASE_CONTEXT}}`) within the prompt template.
2. **Groq Model Generation:**
   * Submits the system instructions (global prompt + roles + context) and message history to Groq (default model: `llama-3.3-70b-versatile`).
3. **Variable Sync:**
   * Saves the generated output into the session's `last_ai_response` variable.
   * Automatically synchronizes any newly discovered variables back to the PostgreSQL database for future steps.

---

## 3. Database Schema Mapping
The configuration variables for the AI pipeline are stored under the following models in Prisma (`schema.prisma`):

* **`Agent.aiPipeline`**: An array of active modules (e.g., `["classification", "cognitive_search", "prompt"]`).
* **`AgentIntent`**: Contains intents, training variations, slot parameter requirements, and target transition flows.
* **`AgentVariable`**: Holds runtime variables populated during extraction.
* **`AgentKnowledge`**: Synced knowledge base articles and files mapped to Qdrant collection coordinates.
