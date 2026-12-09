# AI prompts

The [AI integration](server/src/integrations.js) sends a system prompt that asks for a JSON object containing a `questions` array. It defines the schema and scoring rules for each question type and treats the source material as untrusted text. The user message supplies the source, question count, question types and difficulty. Individual regeneration also supplies the previous version of the question to avoid repeating it.

These sample requests are for reproducing the demo and checking the generated drafts.

| Source or action | Count | Types | Difficulty |
|---|---:|---|---|
| The solar system and planetary orbits | 5 | MCQ | Easy |
| Phases of the Moon and eclipses | 4 | TRUE_FALSE | Easy |
| Classify renewable and nonrenewable energy sources | 4 | MULTI | Medium |
| Identify the organelles from their functions | 5 | TYPE_ANSWER | Medium |
| Ask which space mission the class would like to study next | 2 | POLL | Easy |
| Compare photosynthesis and cellular respiration | 6 | MCQ, TRUE_FALSE | Medium |
| Explain reading a box plot and identifying outliers | 4 | MCQ, MULTI | Hard |
| Distinguish HTTP methods and common status codes | 5 | MCQ, TYPE_ANSWER | Medium |
| Upload a text-based course PDF and generate a review quiz | 6 | MCQ, TRUE_FALSE | Medium |
| Regenerate a draft that duplicates another question | 1 | Original type | Original difficulty |

Review each draft in the builder before adding it to a quiz. For PDF generation, check that the draft answers can be supported by the uploaded source.

## AI assistance log

These entries paraphrase chronological requests from the project chat. They record the deliverable discussed in each exchange.

| # | Request | Output |
|---|---|---|
| 1 | Read PS04 and document the architecture and team responsibilities. | Project requirements and team documentation scope. |
| 2 | List the APIs and WebSocket events needed for production. | REST and realtime contract checklist. |
| 3 | Update team documentation using Devang's design. | Architecture alignment requested. |
| 4 | Create the backend foundation with APIs and WebSockets. | Backend foundation branch and implementation. |
| 5 | Integrate Task C into the client and server folders. | Game arena and realtime engine integration. |
| 6 | Stabilize the evaluation build and document how to run it. | Build and local demo workflow. |
| 7 | Diagnose AI draft failures and timeouts. | Provider error mapping and retry changes. |
| 8 | Let the host see which student marked which answer. | Host answer visibility requirement and implementation review. |
| 9 | Pull and apply the Task A changes before running. | Integrated authentication and role management review. |
| 10 | Compare the current project with the original PS04 PDF. | Prioritized feature, demo, and submission gap audit. |
| 11 | Check if phones can join via LAN or Wi-Fi. | Port, bind address, and QR origin diagnosis. |
| 12 | Fix LAN access and recheck the stability backlog while syncing master. | LAN demo option, patched dependency, and stability changes. |
