---
name: final-review
description: >
  Grill a finished cut before the person sees it: every shot at full size including the
  background, every word and number against the facts, weak seconds named, and a pass or fix
  list. Done by someone who did not edit it. Use when the person says "grill this cut", "final
  check", or "is this ready to show". Not for reviewing raw footage (footage-review).
version: 1.0.0
trigger-phrases:
  - "grill this cut"
  - "final check"
  - "is this ready to show"
tags: [media, review, privacy]
last_reviewed: 2026-12-30
origin: sieve
allowed-tools: Read, Grep, Glob, Write, Bash
---

# Final review

The last gate before the creator watches. It prevents a readable poster, badge or screen behind
the speaker going out to everyone, and a number that is wrong on screen.

## When to use

On every export, including small fixes, before the person is shown it.

Not for: raw footage, or your own edit. Someone other than the editor does this.

## Procedure

1. Confirm the exact file: name, length and version.
2. Look at every shot at full size. Take a frame at least every second and at each cut, and more
   when the camera or speaker moves. Never judge from thumbnails or a contact sheet.
3. In each frame read the background, not only the subject: walls, posters, framed photos,
   certificates, screens and reflections, badges and lanyards, papers, mail, whiteboards, windows,
   street signs and number plates. Zoom into anything with text or a face.
4. Listen to all of it for names, numbers and other people's voices.
5. List every word and number shown or said, and check each against its source. Unchecked means
   fix, not pass.
6. Name the weak seconds with times: where a viewer would leave, and why.
7. Give the verdict: **pass**, or a fix list with time, what is wrong, and the fix, ordered by
   harm (privacy, then truth, then quality).
8. After fixes, review the new export again, all of it.

## Exit criteria

- The verdict names the file it covers and how many frames were checked.
- Every finding has a time and a fix. No findings means saying what was looked at.
- Anything that could not be checked is listed as unknown, and unknown is not a pass.

## Red flags

- "It's only in the background": the viewer can pause.
- "The last version passed": this is a new file.
- A pass with no frames opened at full size.

## Forbidden actions

- Reviewing a cut you edited.
- Editing the file yourself, or showing the person a cut that has not passed.
- Copying private details you find into a commit, a public page or another project. Point to the
  time and say what kind of thing it is.

## Used by

verifier.
