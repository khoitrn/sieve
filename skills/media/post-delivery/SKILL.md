---
name: post-delivery
description: >
  Get an approved video ready to post and keep the record: caption, cover, last checks, posting
  time and results. Nothing publishes without the person's yes. Use when the person says "get
  this ready to post", "write the caption", "schedule it", or "set up auto posting". Not for
  editing the video (edit-plan).
version: 1.0.0
trigger-phrases:
  - "get this ready to post"
  - "write the caption"
  - "schedule it"
  - "set up auto posting"
tags: [media, posting]
last_reviewed: 2026-12-30
origin: sieve
allowed-tools: Read, Grep, Glob, Write
---

# Post delivery

Turn an approved cut into a post the person only has to say yes to. It prevents a good video
going out with the wrong file, a missed privacy problem, or no record of what was posted.

## When to use

After the person approves the final cut.

Not for: editing, replying to comments, or ads.

## Procedure

1. Confirm which file is the approved one, by name and length.
2. Write the caption: the first line works alone, then one thing for the viewer to do. Add only
   hashtags that describe the video.
3. Pick a cover frame that reads at thumbnail size.
4. Run the last check: names, numbers, screens and faces the person hasn't cleared, and the
   licence for every track.
   If anyone paid for the video or gave something free, say so inside the video, spoken and on
   screen, in plain words such as "ad" or "sponsored". A caption alone is not enough in the US
   ([FTC](https://ftc.gov/business-guidance/resources/disclosures-101-social-media-influencers/)).
5. Say when to post, and why that time. Without the account's own numbers, say it is a guess.
6. Choose how it goes out, with the person:
   - the app's own scheduler, where the person taps schedule
   - automatic publishing through the platform's official API, only after the person has set up
     the access themselves and asked for it
7. Show the file, caption, cover and time together, and wait for a yes.
8. Record the link, time, goal and length. Add results a day and a week later.

## Exit criteria

- One package: file, caption, cover, time, and the person's yes or the reason it is waiting.
- A record line for every video that went out.

## Red flags

- "They approved the last one": each post needs its own yes.
- A file newer than the approved cut.

## Forbidden actions

- Publishing, scheduling or replying without the person's yes for that post.
- Signing in, asking for a password, or holding the person's access token in a file or a commit.
- Tools that post by imitating the app, or buying reach.

## Used by

synthesizer.
