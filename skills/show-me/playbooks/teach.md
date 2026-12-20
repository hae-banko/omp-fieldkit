# Teach Over Multiple Sessions

Use when the user wants to learn a topic over successive lessons with practice and feedback.

1. **Orient to the mission.** Treat the current directory as the teaching workspace. Read `MISSION.md`, `NOTES.md`, and relevant `learning-records/`. If the mission is absent or unclear, ask why the user wants to learn the topic and what success looks like; use [skill://show-me/references/MISSION-FORMAT.md](../references/MISSION-FORMAT.md). Confirm any changed mission before updating it and record the reason in a learning record.
   _Done when:_ The mission and relevant learner preferences are known and any change is confirmed.
2. **Select an achievable win.** Use what the user named if it fits the mission; otherwise choose a skill just beyond what the learning records show they can do. Read or build `RESOURCES.md` using [skill://show-me/references/RESOURCES-FORMAT.md](../references/RESOURCES-FORMAT.md). Ground the lesson in high-trust sources and choose one primary source for further study. For experiential wisdom, offer reputable practitioners or communities suited to the user's format and budget.
   _Done when:_ There is one tangible learning objective, a trusted source, and an exercise appropriate to the learner's current skill.
3. **Build the lesson.** Write `.omp/lessons/NNNN-<slug>.html` using the next number. Keep it short, readable, and tied to the mission. Teach only the knowledge needed for the exercise, cite factual claims, and provide immediate feedback where possible. Use retrieval practice and spacing for retention; interleave related skills when it helps practice. Avoid quiz answer-length cues. Read `.omp/assets/` first; reuse or add shared CSS, widgets, and diagrams rather than duplicating them. Link assets as `../assets/<file>`, reference documents as `../../reference/<file>`, and link prior lessons when relevant. Recommend the primary source and invite follow-up questions. Open the lesson if supported.
   _Done when:_ A numbered HTML lesson exists with sources, an exercise, feedback, and working relative links.
4. **Keep the workspace useful.** Save compressed, printable references in `reference/*.html` when reusable; link to shared assets as `../.omp/assets/<file>`. Use [skill://show-me/references/GLOSSARY-FORMAT.md](../references/GLOSSARY-FORMAT.md) when a topic needs a shared vocabulary, and follow that vocabulary in later lessons. Update `NOTES.md` with useful teaching preferences and use [skill://show-me/references/LEARNING-RECORD-FORMAT.md](../references/LEARNING-RECORD-FORMAT.md) to save confirmed insights in `learning-records/NNNN-<slug>.md`; don't record mastery the user hasn't demonstrated.
   _Done when:_ Durable references and changes in the learner's understanding are recorded where warranted, without duplicating lesson text.

## Reply

Give the lesson path, the tangible skill to practice, and the first exercise or next interaction. Link new reference material or learning records if any were saved.
