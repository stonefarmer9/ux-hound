---
name: change-schema
description: Change the findings format or config format safely. Use for any edit to the Finding type, its Zod schema, schemaVersion, or the shape of the user config file.
---

# Change a schema

The CLI, report, benchmark and future UI all read the findings format, and users write the config format. A careless change breaks all of them.

1. **Challenge the need.** Could an existing field, or `evidence.measurements`, hold this? If so, use it.
2. **Classify the change.**

   | Change | Type |
   |---|---|
   | New optional field | Compatible |
   | New required field | Breaking |
   | Renamed, removed or retyped field | Breaking |
   | Same field, new meaning | Breaking |
   | New enum value | Breaking for any code that handles every value |

3. **List every reader and writer** by searching the repo. Include tests, fixtures and docs.
4. **If it is breaking,** stop until there is an accepted decision in `docs/decisions/`. Then raise `schemaVersion` and give files with an older version a clear error or a migration.
5. **Change the Zod schema first** and derive the TypeScript type from it. Never maintain both by hand.
6. **Test** that new data is accepted, bad data is rejected with a useful message, and a saved file from the previous version behaves as intended.
7. **Update section 10 of `docs/spec.md`** in the same pull request.

Keep the schema change in its own pull request. Features that use it come afterwards.
