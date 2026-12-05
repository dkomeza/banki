# Banki

A spaced-repetition app built around writing answers and having an LLM grade them. This glossary fixes the words used for Banki's concepts across issues, code and conversation.

## Language

**User**:
A person who signs in to a Banki installation and owns their own folders, decks, cards, reviews and settings, which no other User sees. An installation has a few Users: the one who did Setup, who is the Admin, and those who accepted an Invite.
_Avoid_: Learner, account, owner, member

**Deck**:
A named set of cards the User studies together, with an optional description and, later, settings of its own. It sits at the root or in one folder, and no two decks beside each other share a name, ignoring case. A deleted deck no longer counts as beside anything. It holds at most 1,000 live Cards; its Cards in Recently deleted don't count, so deleting Cards makes room at once. One already holding more keeps them, but takes no more until it is under.
_Avoid_: collection, set

**Folder**:
A named place that holds Decks and other Folders, nested to any depth, for organizing only: it has no effect on study or scheduling. It sits at the root or in one other Folder, and no two folders beside each other share a name, ignoring case; a Folder and a Deck beside each other may. Deleting a Folder deletes everything in it, together.
_Avoid_: directory, group, category

**Card**:
One thing to remember, written as a Front and a Back in Markdown with LaTeX, in exactly one Deck, optionally with Grading notes. A Deck's delete deletes its Cards with it, together.
_Avoid_: note, flashcard, item

**Move**:
Taking live Cards out of their Deck and putting them in another live one. A moved Card is the same Card: it keeps its Tags, when it was written, and its Reviews, which count for the Deck it is in now. A Move may make a Duplicate.
_Avoid_: transfer, reassign

**Front**:
The side of a Card the User is shown and asked about.
_Avoid_: question, prompt

**Back**:
The side of a Card that holds what the User should recall: what self-rating reveals, and the reference the Grader compares a written answer with. Never the User's own written answer.
_Avoid_: answer, solution

**Grading notes**:
Text on a Card, in Markdown with LaTeX, that tells the Grader what an answer must include or may vary in, such as "must mention both conditions". A Card has them or not. They are never shown while studying, and never hold Images.
_Avoid_: hint, rubric, answer key, notes (alone)

**Tag**:
A one-word label on Cards, such as `irregular-verb`, for finding them again: it has no effect on study or scheduling. A Card carries any number of Tags, and the same Tag on Cards in different Decks is one Tag. A Tag exists only while some Card carries it; it has no name or life of its own to rename or delete.
_Avoid_: label, category, keyword

**Image**:
A picture of up to 5 MB that the User uploads into Banki, kept in the installation's own storage. A Card shows an Image by referring to it from its Markdown, and any number of Cards may refer to the same one. An Image is kept while any Card that isn't Removed refers to it, deleted or not; once none does, it goes for good.
_Avoid_: attachment, upload, asset, media, picture

**Formula**:
One piece of math in a Card, written in LaTeX: inline between `$…$`, or on its own as display math between `$$…$$`. A `\$` is a dollar sign, never the start of a Formula.
_Avoid_: equation, expression, math block

**Macro**:
A short name for LaTeX the User writes often, such as `\R` for `\mathbb{R}`, that Formulas can use, with up to nine arguments. Settings hold Macros for every Deck, and a Deck may have its own, which win over Settings' of the same name for its Cards only. A Card's Formulas use the Macros of the Deck it is in now, so a Move can change how they read.
_Avoid_: shortcut, alias, command (a command is KaTeX's own, such as `\frac`)

**Duplicate**:
A Card whose Front reads the same as another live Card's in the same Deck, ignoring case, spacing and Markdown formatting, but not what is inside a Formula. Banki warns about a Duplicate as it is written and still saves it; an import skips it.
_Avoid_: copy, clone, repeat

**Card file**:
A file in Banki's own versioned JSON format that holds Cards, their Tags and grading notes, and the macros their Formulas use. An import reads one, an export writes one, and the Card prompt asks for one. It never names a Deck or holds Reviews.
_Avoid_: deck file, export file, Banki JSON

**Card prompt**:
The text Banki gives the User to paste into any LLM, with their material, so that it writes a Card file for one Deck: the format and its rules, good flashcard practice, and the Deck's Macros to use. Each Deck keeps its own options for it (card language, number of Cards, difficulty, extra instructions). Banki never sends it anywhere itself.
_Avoid_: LLM prompt, generation prompt, AI prompt

**Import**:
One act of bringing the Cards of a Card file into one live Deck, and the Cards it added. It starts unconfirmed, while the User previews the file's Cards and picks which to keep; one never confirmed is gone after 24 hours. Confirming it adds the Cards, skipping Duplicates and invalid Cards, adds the file's Macros the Deck lacks, and keeps a report of what it did. A confirmed Import can be undone while a Card it added is live: the Undo deletes every such Card, wherever it is now, and leaves the Macros and Images it added.
_Avoid_: upload, batch

**Deletion**:
One act of deleting, and everything it took with it: a Card on its own, a Deck with its Cards, a Folder with everything inside it, or an Import's Undo with the Cards it took. It is restored or removed as a whole. Something deleted earlier on its own keeps its own Deletion. Deleting several picked Cards at once makes one Deletion per Card, though the delete's Undo brings them all back.
_Avoid_: trash item, deleted item

**Recently deleted**:
Where each Deletion waits for 30 days after it, until it is restored or removed.
_Avoid_: trash, bin, archive

**Restore**:
Bringing a Deletion back where it was. A Deck or Folder whose place is gone comes back at the Root, and one whose name is taken beside it comes back as the next free "Name (2)". A Card whose Deck is deleted can't come back until its Deck does, and one whose Deck has no room for it can't come back until the Deck has.
_Avoid_: undelete, recover

**Removal**:
The permanent end of a Deletion: 30 days after it, or sooner when the User deletes it permanently. What it took is gone for good, but the Reviews of its Cards still count, and their Progress resets stay logged.
_Avoid_: purge, hard delete

**Root**:
The top of the folder tree, where Home lists what isn't in any Folder. It is not a Folder itself: it has no name of its own and can't be moved, renamed or deleted.
_Avoid_: top level, home folder

**Session**:
One sitting of studying one Deck, in the browser it started in. Leaving it, finishing its Queue or closing the tab doesn't end it: studying the Deck again in that browser resumes it, at the Card it showed. Only the Session timeout ends it.
_Avoid_: using "session" for being signed in

**Session timeout**:
How long a Session goes without activity before it ends, after which studying the Deck starts a new one. A Setting, 30 minutes unless the User changes it.
_Avoid_: idle limit, session length

**Rating**:
How well the User recalled a Card: Again, Hard, Good or Easy. The User always gives it, by self-rating or by confirming the Grader's suggestion.
_Avoid_: grade, score, ease

**Answer mode**:
How the User answers a Card in a Session: **self-rate** (reveal the Back, then give a Rating) or **write-and-grade** (write an answer first, for the Grader). Settings hold one for every Deck, self-rate unless the User changes it, and a Deck follows it until it is given its own, so changing it changes how every following Deck's next Session starts. A Session starts in its Deck's and keeps whichever the User last switched to, Card after Card.
_Avoid_: study mode, review mode

**Written answer**:
What the User writes for a Card's Front in write-and-grade, typed or handwritten as Ink: what the Grader compares with the Back. It is never stored with the Review. A half-written one is kept with the Session until its Card is rated.
_Avoid_: answer (alone), response, attempt

**Ink**:
A handwritten Written answer as the User wrote it with a stylus: its Strokes, kept as lines, never as a picture, until it is sent to the Grader. Only a stylus writes Ink; a finger or a mouse never does. It belongs to one Card, and is gone once that Card is rated.
_Avoid_: drawing, scribble, sketch

**Stroke**:
One line of Ink, from where the stylus touches the Canvas to where it lifts: the points it passed through, with the pen's pressure at each, and its thickness.
_Avoid_: path, line (alone)

**Canvas**:
The paper a handwritten answer is written on, with the Card's Front placed on it: it has no edges, and the User pans and zooms it with a finger, two fingers or a mouse, never with the stylus, which only writes.
_Avoid_: board, page, scratchpad

**Review**:
One Rating of one Card at one moment, with the time the User spent studying it, at most 2 minutes (time spent editing it, waiting for the Grader, or in its Follow-up chat, is left out), and whether it was self-rated or graded. It is **graded** when the User rated it with the Grader's suggested Rating on screen, whichever Rating they gave, and then keeps that suggested Rating and the Model that suggested it; otherwise it is **self-rated**, I don't know, a Rating given before the suggestion came and one after grading failed included. Reviews, with the Card's Progress resets among them, are the Card's history: they are what FSRS learns from (since the Card's newest Progress reset), and they outlive the Card. Undoing a Rating takes its Review back as if it had never been given.
_Avoid_: answer, attempt, repetition

**Progress reset**:
Putting a studied Card back to New, which the User may choose only while editing it, and never by default. Its Reviews stay and still count in statistics, but FSRS learns about the Card again from its newest Progress reset, and a Rating given before it can't be undone. Each one is kept, so a Card's history shows every Progress reset in its place. "Before" and "newest" go by the Write order, not by their moments.
_Avoid_: forget, reset (alone, which is Edge's), relearn

**Write order**:
The order in which the User's Reviews and Progress resets were written, one place each, shared by both. "Before", "newest" and a Card's history go by it rather than by moments, which a clock can tie or step back. An Undo takes its Review out of the Write order, which can leave a place in it unused. Reviews given before it existed took their places in it by their moments, as well as Banki could tell.
_Avoid_: sequence, seq (outside the code)

**Due**:
A Card is due on the Study day FSRS scheduled it for, from that day's Day start, and stays due until it is reviewed, or until a Progress reset puts it back to New. A Card still in its learning steps is due at an exact moment instead, minutes after its last Review.
_Avoid_: scheduled, pending

**Interval**:
How long a Rating puts a Card off before it is Due again: minutes while it is in its learning steps, Study days after them. The study screen shows each Rating's Interval on its button before the User picks one.
_Avoid_: gap, delay, ivl

**Queue**:
The order in which a Session shows a Deck's Cards: due Cards most at risk first, new Cards mixed in among them in the order they were written, and a Card in its learning steps back when its step is over. Banki answers the next Card one at a time, from the Cards' state and the Session's progress, not as a list fixed at the start.
_Avoid_: playlist, deck order, schedule

**New card**:
A Card with no Review since its newest Progress reset: never rated, every Rating of it undone, or put back to New by a Progress reset. A Session introduces New cards a New-card batch at a time.
_Avoid_: unseen card, fresh card

**Learned card**:
A Card past its learning steps, due on a Study day rather than at a moment, until a lapse puts it back in them. Statistics count a Deck's Cards as new, learning (in their learning steps) or learned.
_Avoid_: mature card, graduated card, stage (which is the pipeline's)

**New-card batch**:
How many New cards a Session introduces before it stops introducing them and offers another batch of the same size. Due Cards and Cards in their learning steps go on regardless. A Setting, 20 unless the User changes it.
_Avoid_: new-card limit, daily new cards, new cards per session

**Learning limit**:
How many of a Deck's Cards may be in their learning steps, first ones or after a lapse, before a Session stops introducing New cards. It introduces them again once fewer are. A Setting, 10 unless the User changes it.
_Avoid_: learning pile, learn-ahead limit

**Predicted recall**:
How likely the User is to recall a Card right now, from FSRS's forgetting curve over its memory state and the time since its last Review. The lower it is, the more at risk the Card is, and the sooner the Queue shows it.
_Avoid_: retrievability, strength, score

**Desired retention**:
The share of its Cards the User wants to still remember when they come due, from 70% to 97%: higher means more Reviews. Settings hold one for every Deck, 90% unless the User changes it, and a Deck follows it until it is given its own. Changing it reschedules every Card it applies to at once.
_Avoid_: target retention (except for a Plan's), retention rate, success rate

**Parameters**:
The numbers FSRS models the User's memory with: FSRS's defaults until a Tuning applies the User's own. The **overall** Parameters are fitted from all of the User's Reviews; a Deck with 1,000 Reviews or more may get **its own**, fitted from its Reviews alone, and follows the overall ones until it does. Everything FSRS works out for a Card (Intervals, due dates, Predicted recall) uses its Deck's current ones. Applying new ones works out the memory state of every Card they apply to again from its Reviews, but leaves its due date as it was until its next Rating.
_Avoid_: weights, FSRS settings, model (the Model is the Grader's)

**Tuning**:
Fitting the Parameters to the User's own Reviews, of every kind and of Cards that are gone too. Banki does it by itself every 200 Reviews, or at once when the User asks (Tune now): first the overall Parameters, then each live Deck with 1,000 Reviews or more, from its own. Each result applies only when it predicts that recall better than the Parameters in use. Reset to defaults puts FSRS's defaults back, for every Deck too, and pauses Tuning by itself until the User next asks for one.
_Avoid_: optimization, training, calibration, fitting (alone)

**Recommended retention**:
The Desired retention, from 70% to 97%, that Banki works out leaves the User remembering the most Cards per minute studied, from their Parameters and their own time and Ratings per Card. It exists only while the Parameters are tuned, and each Tuning works it out again. Banki shows it next to Desired retention, in Settings and in each Deck's settings, and never applies it by itself: the User picks it.
_Avoid_: optimal retention, suggested retention, CMRR

**Plan**:
What a Deck works toward for an exam: a Deadline and a Daily goal. A Deck has at most one. Creating or editing it checks whether the Daily goal covers the Deck's New cards by the Deadline, and says what goal would.
_Avoid_: schedule, study plan, goal (alone)

**Deadline**:
The Study day a Plan works toward, such as the exam day. Studying for it happens on the Study days before it, so it is at least tomorrow. It is a Study day, not a moment, so it stays the same day when the Timezone or Day start changes.
_Avoid_: due date, exam date (in the code), end date

**Daily goal**:
The minutes a day a Plan expects the User to study its Deck, from 5 to 600. A goal, never a limit: nothing stops a Session at it.
_Avoid_: daily limit, quota, minutes (alone)

**Recall rate**:
The share of the review Cards a Session showed that the User recalled the first time: their first Rating in it wasn't Again. New Cards and Cards in their learning steps don't count, so it measures what Desired retention aims at. A Card counts by how it first came in the Session, so a review Card the User then puts back to New (Progress reset) and rates still counts. A Session with no review Card has none.
_Avoid_: accuracy, score, retention (alone)

**Actual retention**:
The share of Reviews of Learned cards, over a range of Study days, whose Rating wasn't Again: how often the User really recalls Cards when they come due, which statistics show beside Desired retention. Every such Review counts, graded or self-rated, of a Card that is gone too. Unlike the Recall rate, it counts Reviews, not a Session's first Ratings.
_Avoid_: true retention, recall rate, retention (alone)

**Email**:
The address the User signs in with, together with the Password. Banki never sends mail to it; it only identifies the User.

**Password**:
The secret a User signs in with, together with the Email. The User picks it during Setup, or when accepting an Invite or using a Reset link.

**Signed in**:
The state of a browser or device that has proven the Email and Password and may use Banki. **Sign in** and **sign out** are the actions that start and end it; signing in lasts until the User signs out or stays away too long.
_Avoid_: logged in, log in, auth session, session

**Setup**:
The one-time first-run step in which the first User picks their Email and Password, done on the Setup page or from a shell on the server. That User becomes the Admin. Until Setup is done, Banki does nothing else; every User after it comes through an Invite.
_Avoid_: onboarding, registration, sign-up

**Admin**:
The User who did Setup, and the only one who sees the Admin screen: there they make and cancel Invites and Reset links, list the Users, and remove a User. The Admin is a User like any other otherwise, and sees none of the others' folders, decks, cards, reviews or settings. One for now.
_Avoid_: owner, superuser, administrator

**Invite**:
A one-time link the Admin makes, and sends however they like, that lets one person become a User: they open it, pick their own Email and Password, and are signed in. It isn't tied to an Email, and may carry a short note that only the Admin sees. It works once, for 7 days, until the Admin cancels it.
_Avoid_: invitation, sign-up link, registration

**Reset link**:
A one-time link the Admin makes for another User who forgot their Password, since Banki can't email them. Opening it sets a new Password, signs that User out everywhere and signs them in on that browser. It works once, for 24 hours, until the Admin cancels it, and a User has at most one at a time.
_Avoid_: recovery link, magic link, password reset email

**Setup token**:
A one-time code that Banki prints to its logs while Setup isn't done, and that the Setup page asks for. It proves that whoever does Setup can see the server, so a stranger who reaches a fresh installation first can't claim it.

**Settings**:
The User's choices that apply across every device, kept on the server and changed on the Settings page. Choices that belong to one device only, such as the theme, are not Settings.
_Avoid_: preferences, config

**Timezone**:
The timezone Banki counts the User's days in. Banki takes it from the first browser the User signs in with and changes it only when the User does, even when a device is in another timezone.

**Day start**:
The hour, in the User's Timezone, at which one Study day ends and the next begins. 4:00 a.m. unless the User changes it.
_Avoid_: rollover, cutoff

**Study day**:
The day a moment belongs to for everything Banki counts per day: due cards, daily minutes, statistics. It runs from one Day start to the next, so studying at 1:00 a.m. counts toward the day before. A review's Study day follows from when it happened and the current Timezone and Day start, so changing either moves past reviews too.
_Avoid_: calendar day, date

**Grader**:
The LLM, reached through OpenRouter, that turns a written answer into a suggested rating with feedback, and answers the Follow-up chat about it. It only suggests: the User always confirms the rating.
_Avoid_: AI, judge, provider

**Grader agreement**:
How often the User keeps the Grader's suggested Rating: the share of graded Reviews whose Rating is the suggested one. A low one is a sign the Grader is too lenient or too strict, and it can be told apart by the Model that suggested.
_Avoid_: accuracy, override rate, grader score

**Feedback**:
What the Grader says about a Written answer beside its suggested Rating: what was right, what was missing or wrong, down to the step where a derivation went wrong. It is in the Written answer's language. It is never stored with the Review or on the server, but, with the suggested Rating and the Highlights, kept with the Session until its Card is rated.
_Avoid_: explanation, comment, verdict

**Highlight**:
A part of the Back that a Written answer is missing, or a part of the Written answer that is wrong, which the Feedback points at. It marks the text as the User wrote it, so a repeated phrase is never ambiguous.
_Avoid_: annotation, mark, error

**Follow-up chat**:
A conversation with the Grader about one graded Card, after its Feedback and before its Rating: the User asks, such as "why is that wrong?", and the Grader answers, knowing the Card, the Written answer and its grade. It never changes the suggested Rating. Rating the Card ends it. Like the Feedback, it is never stored with the Review or on the server, but kept with the Session until its Card is rated.
_Avoid_: conversation, thread, tutor, chat (alone)

**API key**:
The User's OpenRouter key, which the Grader runs on and bills to. It is a Setting, but once stored it never leaves the server: Settings shows only its last four characters.
_Avoid_: token, secret

**Model**:
The LLM the Grader runs, picked in Settings from Banki's curated list of models that read handwritten math well. A User who hasn't picked one has the default.
_Avoid_: engine, provider

**Preview**:
A disposable installation of Banki built from one commit of a branch, already set up and holding Seed data, so the change can be tried on any device. Its Users are the Seed data's. Every Preview is either a PR Preview or a Slug Preview, and the two never make room for each other.
_Avoid_: staging, review app, preview account

**PR Preview**:
The Preview of an open pull request. It is rebuilt from scratch on every push. It is removed when the pull request closes, when it goes a while without a push, or when it is evicted to make room for newer ones; a removed PR Preview of an open pull request comes back on its next push.

**Slug Preview**:
A Preview of any branch, without a pull request, asked for by its Slug: for example one per variant of a prototype. It is rebuilt only when it is asked for again. It is removed when it is asked to go, when its time to live runs out, or when it is evicted to make room for newer ones, and it doesn't come back by itself.
_Avoid_: prototype preview, branch preview

**Slug**:
The short name a Slug Preview is asked for by and reached at. One branch holds a Slug at a time, and the Slug is free again once its Slug Preview is removed.

**Seed data**:
The fixed sample content a Preview, or a developer's local copy, starts with: the same on every run, so two builds can be compared screen by screen. It holds two Users, each with content of their own: the Admin, whom a Preview is signed in as, and a second User no one can sign in as, with a pending Invite.
_Avoid_: fixtures, demo data

**Edge**:
The long-lived installation at `edge.banki.dkomeza.com` that runs the newest commit of `main`. Unlike a Preview, it keeps its data across deploys and migrates it in place, so a migration that breaks existing data shows there before a Release. It starts with Seed data and goes back to it only when it is reset.
_Avoid_: staging, main preview, nightly

**Production**:
The installation at `banki.dkomeza.com` that holds the User's real data and runs the newest Release, once Edge has run that Release's commit.
_Avoid_: prod, live

**Long-lived installation**:
Edge or Production: an installation that keeps its data across deploys, unlike a Preview, and that no Preview can reach.
_Avoid_: installation (alone, which a Preview is too), permanent deployment

**Release**:
A numbered version of Banki, `v0.1.0` and up, cut when the Maintainer merges the Release PR. Its images are the very images Edge ran, and its notes say what changed for the User.
_Avoid_: build, deploy

**Snapshot**:
The copy of an Edge or Production database taken before each deploy, which the deploy restores if the new version fails its health check.
_Avoid_: backup

**Reset**:
Putting Edge back to Seed data, on the Maintainer's request, after taking a Snapshot of what it held. Production is never reset.
_Avoid_: wipe, reseed

### Building Banki

**Maintainer**:
The person who plans, reviews and merges changes to Banki. Not the User of an installation, even when it is the same person.
_Avoid_: user, developer, owner

**Stage**:
One piece of work on an issue that an agent does unattended: building a prototype's Variants, implementing the spec, fixing after Acceptance feedback, or rebasing a pull request that conflicts with `main`. An issue's status says which Stage comes next, and for the rebase, GitHub.
_Avoid_: job, task, step

**Runner**:
The container on the home server that runs Stages, apart from the Previews and the pull agent.
_Avoid_: agent runner, worker

**Dispatcher**:
The part of the Runner that decides, without an LLM, which Stage starts next and whether usage allows it.
_Avoid_: scheduler, orchestrator

**Broker**:
The part of the Runner that holds its keys, in a container of its own, and hands the Dispatcher and the Stages short-lived tokens made from them, so neither ever sees a key.
_Avoid_: token service, credential proxy

**Dashboard**:
The read-only web page, for the Maintainer alone, that shows what the Runner and the Dispatcher are doing and what each issue went through: the Stages running and waiting, every Stage's attempts and logs, and the Dispatcher's decisions. It changes nothing.
_Avoid_: status page, console, admin panel

**Ceiling**:
The share of the weekly usage window above which the Dispatcher starts no new Stage, but an urgent issue's. The Maintainer's own use counts toward it, so whatever is left above it stays theirs.
_Avoid_: budget, quota

**Variant**:
One candidate design in a prototype, built on a branch of its own and tried on its own Slug Preview.
_Avoid_: option, mock-up

**Design Review**:
The status in which the Maintainer tries a prototype's Variants and either picks one or asks for another round.

**Reference**:
The screenshots of the chosen Variant, which the implementation is built to and reviewed against.
_Avoid_: mock

**Acceptance**:
The status in which the Maintainer tries a finished pull request's Preview, and either sends feedback back or merges it.
_Avoid_: QA, UX review, sign-off
