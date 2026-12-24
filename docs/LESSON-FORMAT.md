# Writing a lesson in `lesson.txt`

A lesson folder holds `lesson.json` (title, level, skill, …) and `lesson.txt` (the content).
The build turns it into a page with the shared design, a stage bar, self-checking exercises,
a printable worksheet and (in Teacher view) teacher notes and the answer key.

```bash
npm run new -- english/grammar/my-lesson --title "My lesson" --txt
```

## `lesson.json` fields used by these lessons

| field | values |
|---|---|
| `level` | `A0` `A1` `A2` `B1` `B2` `C1` |
| `skill` | `grammar` `vocabulary` `listening` `reading` `speaking` `writing` |
| `minutes` | planned length |
| `scene` | illustration: `talk home city cafe food travel work school health nature weather money tech time idea news letter people music shop` |
| `goals` | "Can do" lines separated by `;` |

## Blocks

Each block starts with `@name Optional title`. Use them in any order and mix them; lessons should not all look alike.

| block | one line means |
|---|---|
| `@warmup` | `question \| help shown on tap` |
| `@text` | paragraphs |
| `@rule` | `name \| form \| example; example \| note` (one card per line) |
| `@table` | `cell \| cell` (first line is the header) |
| `@words` | `word \| meaning \| example` (also appears on the Word banks page) |
| `@dialogue` | `Speaker: line` (shown, can be played) |
| `@listen` | `Speaker: line` (hidden script, computer voice) |
| `@reading` | paragraphs |
| `@model` | a model text |
| `@speak` | `- task` (with a timer) |
| `@roles` | `Name: secret card` |
| `@taboo` | `word \| words not to say` |
| `@homework`, `@teacher` | `line` (`@teacher` shows only in Teacher view) |
| `@links` | `label \| https://…` |
| `@timed` | a 60-second round made from the `?` questions of the lesson |
| `@write` | prompt, then `- checklist point` lines |

`**bold**` highlights a word in the level colour. A line must not start with `@` unless it is a block name.

## `@quiz`

```
? Question                 (multiple choice)
+ right answer
- wrong answer | why this one is wrong
! explanation

= She ___ (go) home. :: goes;is going :: explanation :: optional hint
~ Put in order. :: where does she live :: explanation
^ He *don't* like it. :: doesn't :: explanation        (find and fix the mistake)
& Match. :: left=right|left=right :: explanation
% Sort. :: Column one / Column two :: card>1|card>2 :: explanation
```

`::` separates the parts, so do not use it inside a sentence. In `~` use `_` to keep two words together.
Questions that follow `@reading` or `@listen` keep their order; others are shuffled.

## `@scenario`

```
@scenario At the counter
setup: You want a large tea.
Barista: What can I get you?
+ A tea, please. | why it works
- Give me tea. | why it does not
! the takeaway
```

Every turn needs exactly one `+` reply (the last line may be a closing remark with none).
