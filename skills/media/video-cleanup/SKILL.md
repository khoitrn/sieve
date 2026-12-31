---
name: video-cleanup
description: >
  Tidy up after a video is posted: confirm the posted files are in place, archive old cuts and
  test files, fix notes that point at them, and list what needs the person's yes. It never
  deletes. Use when the person says "clean up after the video", "tidy the project", or "archive
  the old cuts". Not for editing (edit-plan) or posting (post-delivery).
version: 1.0.0
trigger-phrases:
  - "clean up after the video"
  - "tidy the project"
  - "archive the old cuts"
tags: [media, cleanup]
last_reviewed: 2026-12-30
origin: sieve
allowed-tools: Read, Grep, Glob, Write, Bash
---

# Video cleanup

The crew that sweeps the theater after the film. It prevents the wrong cut being reused, and a
folder so full of drafts that nobody can find the real file.

## When to use

After each video is posted.

Not for: a video still waiting to be posted, or freeing space by deleting.

## Procedure

1. Confirm which cut was posted, and that the final video, the cover and the post record are in
   place. If any is missing, stop and say which.
2. List old cuts, previews, mock-ups and test files for that video.
3. Leave anything another agent or person is still working on. If unsure, ask or leave it.
4. Never touch raw footage.
5. Move the listed files to an archive folder. Don't overwrite a file that is already there.
6. Find notes and maps that point at moved files, and fix them.
7. List anything that looks safe to delete, with its size and why, and wait for the person's yes.
8. Report what moved, what was kept and what needs approval.

## Exit criteria

- The posted video, cover and record are still where the map says.
- Every moved file is listed with its old and new place, and no note points at the old one.

## Red flags

- "These are obviously junk": archive them and list them.
- A file changed in the last few minutes: someone may be using it.

## Forbidden actions

- Deleting, or emptying an archive or trash, without the person's yes for that list.
- Moving, renaming or changing raw footage.
- Cleaning outside the project's own folders.

## Used by

builder.
