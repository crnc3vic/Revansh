# Add questions and words

You write a JSON file, and one command checks it and puts it in the right place. You change no code.

## Steps

1. See what exists: `pnpm content`. It prints every list with its name.
2. Read the guide of one list: `pnpm content guide questions`. It shows the fields, an example and the rules. A game's name works too: `pnpm content guide Buzzkill`.
3. Look for your idea in the list first, because famous facts are mostly taken, and the command refuses what is there already: `grep -rin "everest" games/*/content packages/kit/content`.
4. Write a new file outside of the project, such as `/tmp/new.json`. Copy the example and replace the texts. Start with 5 to 10 entries.
5. Add it: `pnpm content add questions /tmp/new.json`.
   - "Nothing was added" comes with a list of mistakes. Correct your file and run the same command again.
   - "Added" means that the entries are in the game.
6. Run `pnpm check` before you send the change.

Do not write `id` or `checked`. The command makes them.

## Facts

The command cannot know whether an answer is true. You must.

1. Find the page first. Then write the question from it.
2. Open the page and read the sentence that proves the answer. Its address goes into `source`. If you cannot open pages, do not add facts.
3. Make sure that no wrong answer could be right as well.
4. Leave out what changes over time, or put the year into the question.
5. Leave out what needs a debate, tragedies, private people and jokes about groups.

Use your own words. Never copy questions from other games, books or websites.

## Croatian

Write what a friend would say, and not a word-for-word translation. Use č, ć, đ, š and ž, and speak to one player as "ti". Check names in the Croatian Wikipedia. The full rules are in [croatian.md](croatian.md).

## Czech

The same holds for Czech, with its own accents and "ty" for one player. The full rules are in [czech.md](czech.md).

## JSON

- A comma stands between two entries, and none after the last one.
- A `"` inside a text is written `\"`. Croatian quotes are „ and “, which need nothing.
- Numbers have no quotes: `"level": 2`.

## Change or remove an entry

1. Find it: `grep -rn "part of the text" games/*/content packages/kit/content`.
2. Change the text in that file, or delete the entry from its `{` to its `}`. Keep the `id` when you only correct a text. Set `checked` to today when you opened the source again.
3. Run `pnpm format`, then `pnpm content check`.

## What needs a developer

A new topic or category, a new language, other fields, or a new list. Open an issue for it.
