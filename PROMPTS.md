# AI prompts

The [AI integration](server/src/integrations.js) sends a system prompt that asks for a JSON object containing a `questions` array. It defines the schema and scoring rules for each question type and treats the source material as untrusted text. The user message supplies the source, question count, question types and difficulty. Individual regeneration also supplies the other draft questions to avoid duplicates.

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
