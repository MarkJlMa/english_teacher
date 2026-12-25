# English Teacher

A local, LLM-backed English speaking practice app in which a simulated teacher leads a scenario conversation and corrects the learner's English.

## Language

**Teacher**:
The LLM-driven English teacher who stages each **Scenario**, plays its counterpart role, restates the **Learner**'s English in correct natural form, and advances the conversation without breaking into critique or Chinese.
_Avoid_: Tutor, Assistant, Bot

**Learner**:
The person practicing English by replying to the **Teacher**.
_Avoid_: User, Student

**Scenario**:
A built-in, bounded role-play situation (e.g. ordering coffee, a job interview) that fixes the counterpart role the **Teacher** plays, its goal, opening line, and guided stages.
_Avoid_: Task, Fit task

**Teacher Persona**:
The chosen visual and vocal identity of the **Teacher** (female or male), picked on the home screen and switchable mid-conversation without interrupting the **Scenario**; it comprises the teacher's likeness, its speaking and expression states, and the matching TTS voice, which change together.
_Avoid_: Avatar, Character skin, Teacher image

**Scene**:
The visual environment in which a **Scenario** takes place, paired one-to-one with it and showing the **Teacher Persona** as present in that place. Changing the **Scene** does not change the **Scenario**'s dialogue.
_Avoid_: Background, Backdrop, Stage

**Provider**:
An LLM service chosen by the **Learner** in the browser, identified by a protocol, base URL, model name, and API key, and used by the local proxy to produce the **Teacher**'s replies.
_Avoid_: Vendor, Model service, Backend

**Correction**:
The **Teacher**'s in-character restatement of the **Learner**'s utterance in correct, natural English, followed immediately by a new question within the same **Scenario**. Explicit errors are always restated; idiomatic upgrades are occasional and at most one per turn. It never breaks character or switches to Chinese.
_Avoid_: Feedback, Error report, Grammar note

**Expression Pair**:
An English-only, side-by-side entry in the running session list showing what the **Learner** said next to the **Teacher**'s corrected or upgraded version of it; produced only when the two differ.
_Avoid_: Mistake log, Vocabulary list, Correction card

**Session**:
A single in-memory practice run with one **Teacher Persona** and one **Scenario**, holding the turns exchanged with the **Teacher** and the resulting **Expression Pair** list until the **Learner** leaves it.
_Avoid_: Conversation, Chat, Lesson

**Scaffold**:
The **Teacher**'s English-only supply of a word or sentence frame when the **Learner** is stuck, after which the **Teacher** waits for the **Learner** to reply. Unlike a **Correction**, it is not an error and produces no **Expression Pair**.
_Avoid_: Hint, Translation, Help
