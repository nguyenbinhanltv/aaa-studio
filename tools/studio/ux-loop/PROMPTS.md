# Studio UX Loop · A kit of prompts of its own

Open Claude Code in the root folder of the repository. The commands below use relative paths, so they can be pasted as they are. To copy with a button, open the [page for choosing a prompt](index.html) from your computer. For another application, keep the [playbook](PLAYBOOK.md) and the [questions](LENSES.md) side by side and use the absolute path to PLAYBOOK.md.

## How to use it

1. Open Claude Code in the target workspace, preferably on a branch or in a working folder of its own. Allow it to read the two prompt files if Claude asks. Paste prompt 01 to survey. Choose 04 to try exactly one change.
2. Choose **one** of two ways to run it. Paste 02 into the Claude Code session to run every 30 minutes, or make a Local task in Claude Desktop in the target folder with the text of 03 and an Hourly schedule. Give it a name of its own, so that it is easy to find and cancel. Use a working folder that stays the same between runs, so that the right memory is read.
3. Whenever you want to change direction, paste a FOCUS command. It replaces the goal of the coming turns. Do not add another loop. A separate AUDIT command observes once and does not change the STEP schedule. If you only want a long survey, use the text of command 05 with /loop 30m in front, in place of command 02.
4. Use 11 to argue against the changes, 12 to see progress, 13 to pause, 14 to restore the memory, 15 to stop. Use command 02 again only when you are sure that no duplicate schedule is left. Pressing Esc does not cancel a fixed schedule.
5. A schedule can use up quota without changing any code. You can begin with 60 minutes, or run it in shifts. Tell a turn with evidence of an improvement from one that only surveyed.

## Limits

By Claude Code's documents, a /loop schedule expires, runs inside the session and waits until the running turn has ended. From version 2.1.330 on, a new repeating schedule lasts 30 days. To run for long on your own computer, use Scheduled tasks in Local mode. The computer has to be awake, the application open, and rights and quota sufficient. Read the documents again when the version changes.

- [The /loop command](https://code.claude.com/docs/en/scheduled-tasks)
- [Local schedules in Claude Desktop](https://code.claude.com/docs/en/desktop-scheduled-tasks)

## 01 · Start and draw the map

```text
Read "tools/studio/ux-loop/PLAYBOOK.md" again. Run one INIT turn. Find out by yourself, from the evidence at hand, what the product is, who its groups of users are and which 5 journeys matter most. Begin with the core task that is repeated most often. Do not change code yet. Return where the memory is and the one item to treat first.
```

## 02 · Repeat automatically in Claude Code

```text
/loop 30m Read "tools/studio/ux-loop/PLAYBOOK.md" again. Run exactly one STEP that improves the UI/UX locally. Go on from the memory, change only one problem that was reproduced, compare before and after, write down the result and end the turn. If it is locked, paused or has no new signal, only report the status.
```

## 03 · Repeat for long with Claude Desktop

```text
Read "tools/studio/ux-loop/PLAYBOOK.md" again. This is one run of the Studio UX Loop schedule. If there is no state yet, run INIT. If there is one, do exactly one STEP. Do not make a schedule yourself. Keep the present rights as they are. End after updating the memory.
```

## 04 · Try one turn without a schedule

```text
Read "tools/studio/ux-loop/PLAYBOOK.md" again. Run one STEP. Prefer a detail that interrupts the main task. I allow you to change locally one small cause that was reproduced, with a fitting test. Leave every change outside this scope as it is. Do not publish.
```

## 05 · Only observe, change nothing

```text
Read "tools/studio/ux-loop/PLAYBOOK.md" again. Run AUDIT for one flow; only read the code and check with made-up data. Find the moment at which the user has to stop and guess what to do next. Record the finding, a picture or the steps that reproduce it, and the condition for accepting a solution. Do not change the application.
```

## 06 · Look closely at every visual detail

```text
Read "tools/studio/ux-loop/PLAYBOOK.md" again. Set FOCUS for the next 8 turns to groups K and L. Each turn chooses only one detail of visual hierarchy, alignment, spacing, text, selected state or contrast. Take a picture of the same area before and after. If the difference is only a matter of taste, leave it.
```

## 07 · Speed up expert work

```text
Read "tools/studio/ux-loop/PLAYBOOK.md" again. Set FOCUS for the next 6 turns to groups C, D, J and Q. Follow a practised user who repeats a task many times. Each turn chooses one needless click, one moment of leaving the keyboard, one lost selection or one place that has to be found again. Measure the number of actions and keep the present way of working.
```

## 08 · Look at one component in every state

```text
Read "tools/studio/ux-loop/PLAYBOOK.md" again. Set FOCUS for the next 10 turns to [NAME OF SCREEN / COMPONENT]. Make a table of the states that really exist. Try one after another: normal, hover, focus, pressed, selected, disabled, empty, waiting, error, recovery. One state each turn. When no applicable state is left, go back to choosing by yourself.
```

## 09 · Find faults in difficult situations

```text
Read "tools/studio/ux-loop/PLAYBOOK.md" again. Set FOCUS for the next 6 turns to groups I, M, N and O. Use trial data and simulated delay. Each turn tries exactly one case of cancelling, pressing twice, trying again, changing the object, closing halfway or recovering from an error. Do not touch real data.
```

## 10 · Concentrate on canvas and timeline

```text
Read "tools/studio/ux-loop/PLAYBOOK.md" again. Set FOCUS for the next 6 turns to groups G, H and P if the application has a canvas or a timeline. Check for stutter while dragging, where things land, zooming around the pointer, frames in step, covering layers and legibility. Each turn chooses one situation and measures before it optimises.
```

## 11 · Argue against the recent changes

```text
Read "tools/studio/ux-loop/PLAYBOOK.md" again. Run REVIEW. Look at no more than the 10 latest turns like an independent reviewer. Find where an inconvenience moved from one person to another, where a change of looks has no benefit, or where a cost in speed was overlooked. Check one risky case again. Do not change anything more yourself.
```

## 12 · Report progress

```text
Read "tools/studio/ux-loop/PLAYBOOK.md" again. Run STATUS. Say how many separate actions were checked, how many improvements were verified, which items were good as they were, which are still blocked, and the five unexamined areas with the highest priority. Do not count commits as progress.
```

## 13 · Pause

```text
Read "tools/studio/ux-loop/PLAYBOOK.md" again. Run PAUSE. Save the present situation, including every trial that has not ended. Do not start a new change. The schedule may go on waking up until it is cancelled.
```

## 14 · Restore after a change of session

```text
Read "tools/studio/ux-loop/PLAYBOOK.md" again. Run RESUME. Read the state again and check the diff and old processes. Say what is done, what has to be verified and what the next step is. Check the schedules in the session before you suggest a new one. Do not set a schedule yourself.
```

## 15 · Stop and cancel the right loop

```text
Read "tools/studio/ux-loop/PLAYBOOK.md" again. Run STOP. Cancel exactly the /loop schedule of Studio UX Loop in this session whose text leads to the PLAYBOOK.md above. Cancel no other schedule. If there are several duplicates, list their IDs so that they can be told apart. If the schedule belongs to Desktop, say plainly that I have to switch that task off in Scheduled. Report unfinished work and the state of the schedules after you checked.
```
