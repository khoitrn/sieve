---
name: mirror-posts
description: >
  Turn an approved video into matching posts for the person's other platforms, from its
  transcript and in their own words. Each post needs the person's yes. Use when the person says
  "mirror this", "post this on X too", "turn this video into posts", or "pull the transcript and
  repost". Not for writing the video (short-form-script) or publishing it (post-delivery).
version: 1.0.0
trigger-phrases:
  - "mirror this"
  - "post this on X too"
  - "turn this video into posts"
tags: [media, posting, repurposing]
last_reviewed: 2026-12-30
origin: sieve
allowed-tools: Read, Grep, Glob, Write
---

# Mirror posts

One video, said once, reaches the other places the person posts. It prevents copying one caption
everywhere, and posts that claim more than the video did.

## When to use

After the person approves the final cut. The video's first platform goes first.

Not for: a video that isn't approved, or another creator's content.

## Procedure

1. Get the transcript of the approved file. If there is none, have the builder make one from
   that file, and correct names and numbers against what was said.
2. Ask which platforms to mirror to. Use only the ones the person named.
3. Write one post for each, using the person's own sentences:
   - a short-post platform such as X: the hook, the point and one next step, within its limit
   - a longer feed such as Facebook or LinkedIn: the same story in a few short paragraphs
   - a video platform: the same file, with a title that says the point
4. Check each post against the transcript. Every fact and number must be in the video.
5. Check each platform's current limits, and whether a paid or gifted video needs its
   disclosure repeated in the post.
6. Show all posts together and wait for a yes to each one.
7. Publishing follows post-delivery. Record each link beside the video's record.

## Exit criteria

- One post per named platform, each matching the transcript, with a yes or the reason it waits.

## Red flags

- The same text pasted on every platform.
- A line that sounds better than what the person said.

## Forbidden actions

- Publishing, scheduling or replying without the person's yes for that post.
- Signing in, or asking for a password or access token.
- Mirroring other people's videos, or adding a claim the video doesn't make.

## Used by

synthesizer.
