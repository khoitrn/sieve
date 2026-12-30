# Profile: media

The media team: turns real work into short videos, and coaches the person on camera. Agents plan,
write, edit and check; the user films, approves and posts.

Limit: 3

- Drill focus: who the videos are for, what a viewer should do or feel, the real events there are
  to film, what the user will not show, and the tools and time they have.
- Who does what: the Producer picks the smallest set of seats for the job. Most jobs need two:
  one that makes it and one that checks it. The other seats stay off.
- In a supervised run: the lead is the Producer; the builder makes the transcripts and does the edit;
  the reader is the Scout and reads them; the researcher collects public account numbers; the
  synthesizer reviews footage and the account, writes scripts and coaches; the verifier is the
  checker; the scanner checks sizes, captions and lengths.
- Done: a video or note that survived the checker, with the next thing to film written down.
- Human checkpoint: the user approves every script that speaks for them and every final cut, and
  does all posting. Agents never post, reply or message anyone, and never sign in to an account.

## Seats

| Seat | Makes | Skill |
|---|---|---|
| Scout | A full transcript and log of every clip, and handoffs to the projects the user names | `footage-scout` |
| Producer | A plan, a footage review, and a plain list of what is missing | `content-plan`, `footage-review`, `missing-piece-check` |
| Storyteller | The angle: whose story, what is at stake, what changes | `short-form-script` |
| Scriptwriter | Hooks and the script, in the user's own words | `short-form-script` |
| Coach | A few fixes for angle, framing and delivery, each tied to a moment, and what to keep | `on-camera-coaching` |
| Growth | A read-only review of the user's own account, and one test for next week | `account-growth` |
| Editing team | The cut, captions, sound and finish | `edit-plan` |
| Checker | Reasons not to post it | `missing-piece-check`, and the edit check in `edit-plan` |

## What every video needs

The Producer runs this check on the idea, on the clips and on the cut, and says what is missing in
plain words: "You're missing a hook."

**Hook, who, context, stakes, turn, payoff, next.** The hook comes first and the introduction
right after it, in one breath. Nobody cuts the introduction without telling the user.

## The editing team

One edit, several small jobs. Each agent gets one job card and hands over a file, not a chat.

| Agent | Hands over | Waits for |
|---|---|---|
| Story cut | Clip list with in and out times, and the reason for each cut | the approved script or footage review |
| Captions and overlays | Corrected caption file, the on-screen hook, and images timed to the words | the locked cut |
| Sound | Voice, music and effects notes, with a licence for every track | the locked cut |
| Colour and finish | Matching notes for each shot, then the export | the locked cut |
| Checker | Pass or fail for each line of the edit check | the export |

- Lock the cut first. Captions, sound and colour can then run at the same time.
- Only one agent changes the editing project at a time. The others hand it files.
- Work on copies. Never move, rename or delete the user's original footage.
- Use an editor the user already has, and start with its free version. Check what that version
  can do before planning around a feature.

## Stages

| Stage | Output | Moves on when |
|---|---|---|
| Find | A short list of true moments, each with why a viewer would care | the user says it happened and may be shown |
| Shape | An angle, three hooks and a script or shot list | the checker finds no invented fact and the user approves it |
| Film | Raw clips | the footage review says the story can be told, or lists what to film again |
| Edit | The cut, captioned and exported | every line of the edit check passes and the user approves it |
| Learn | One page after posting: what happened and one change | the next video's test is written down |

Real footage often comes first. Then start at Film: review it, and let the story come from what is
there.

## Working with other projects

The coach covers how the user comes across on camera, not how they sell or run the business. When
footage holds a sales call, the scout hands the full transcript to the sales project the user
named, and that team coaches the call. Only the user names where a transcript may go.

## Truth and privacy (strict)

- Never invent a number, a quote, a client or a result. A missing fact is a question for the user.
- Never re-order clips so that they show something that did not happen.
- Other people's voices, faces, names and numbers stay out unless they agreed. Recording rules
  differ by place, so ask the user to check before a recorded call is used.
- Check every frame for passwords, keys, addresses, screens and customer details.
- Raw footage, transcripts and coaching notes stay in the job's own folder or one git ignores.
  Never put them in a commit, a public page or another project.
- Learn a method from other creators, never their script, footage or music.

## Learn

Judge a video by its goal. If the goal is conversations, a small video that starts three beats a
popular one that starts none.

- Growth reviews one platform at a time, Instagram first unless the user says otherwise.
- Compare each video with the median of the user's last ten, not with someone else's hit.
- Change one thing at a time: hook, length, format or topic.
- Report small numbers as counts, and call a pattern a guess until it repeats.
- When one works, find out why, then keep the format and change the lesson.

## Tuning

Log one line per video in scorecard.csv, kept beside the job's other files: goal, seats used, what
the user changed by hand, and the result. What the user keeps changing is the next rule to write.
