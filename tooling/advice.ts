const NO_ANY =
  "Start with `unknown` where the value enters, then parse it with Zod.";
const NO_CASTS = "Don't cast. Parse outside data with Zod, or fix the type.";
const NO_SIDE_EFFECTS =
  "Take the result as an argument. Decision 0003 says which package may do this.";
const NO_ENUMS =
  "Use a union of strings instead of an enum, such as `'low' | 'high'`.";

const TYPESCRIPT = {
  // Oxlint gives no advice for these, or advice that breaks our standards.
  "ban-ts-comment":
    "Fix the type error. No comment may hide it, @ts-expect-error included.",
  "consistent-type-assertions": NO_CASTS,
  "consistent-type-imports":
    "Use `import type` at the top of the file, from a package you may import.",
  "no-explicit-any": NO_ANY,
  "no-non-null-assertion": "Check for the missing value, and handle it.",
  "no-this-alias": "Use an arrow function, which keeps the same this.",
  "no-unsafe-function-type":
    "Write out what it takes and returns, such as `() => string`.",
  "no-unsafe-declaration-merging":
    "Give the class and the interface different names.",

  // Every type aware rule we turn on, because most come with no advice.
  "await-thenable":
    "Remove the await, or call something that returns a promise.",
  "consistent-return": "Return a value on every path, or on none.",
  "no-array-delete": "Remove the item with splice, or filter into a new array.",
  "no-base-to-string":
    "Pick the field to show. The whole object prints as [object Object].",
  "no-duplicate-type-constituents": "Remove the repeated type.",
  "no-floating-promises": "Await it, or return it so the caller can.",
  "no-for-in-array": "Use for...of, or entries() if you need the position.",
  "no-generated-empty-object-type": "Say which fields the object has.",
  "no-implied-eval": "Pass a function, not a string of code.",
  "no-meaningless-void-operator":
    "Remove void. The value is already undefined.",
  "no-misused-spread": "Copy the fields or items you need by name.",
  "no-redundant-type-constituents":
    "Remove the type that the other one already covers.",
  "no-unnecessary-boolean-literal-compare":
    "Use the value itself. It is already a boolean.",
  "no-unnecessary-template-expression": "Use the string without a template.",
  "no-unnecessary-type-arguments": "Remove it. It is already the default.",
  "no-unnecessary-type-assertion": "Remove it. The type is already right.",
  "no-unnecessary-type-conversion":
    "Remove it. The value already has that type.",
  "no-unnecessary-type-parameters":
    "Use the actual type. This parameter is only used once.",
  "no-unsafe-argument": NO_ANY,
  "no-unsafe-assignment": NO_ANY,
  "no-unsafe-call": NO_ANY,
  "no-unsafe-class-instance-assignment":
    "Create an instance of the class the type names.",
  "no-unsafe-enum-assignment": NO_ENUMS,
  "no-unsafe-enum-comparison": NO_ENUMS,
  "no-unsafe-member-access": NO_ANY,
  "no-unsafe-return": NO_ANY,
  "no-unsafe-type-assertion": NO_CASTS,
  "no-unsafe-unary-minus": "Turn the value into a number first.",
  "no-useless-default-assignment":
    "Remove the default. The value is never undefined.",
  "require-array-sort-compare":
    "Pass sort a compare function. Without one it sorts as text.",
  "restrict-template-expressions":
    "Turn the value into the text you want first.",
  "switch-exhaustiveness-check": "Add a case for each value it lists.",
  "unbound-method": "Call it on its object, or wrap it in an arrow function.",
};

/** What to do instead, by the rule code Oxlint prints. */
export const ADVICE = new Map([
  ...Object.entries(TYPESCRIPT).map(([rule, advice]): [string, string] => [
    `typescript(${rule})`,
    advice,
  ]),
  ["syntax", "Fix the syntax, or no rule can read this file."],
  ["unicorn(no-thenable)", "Rename it. Await calls anything named then."],
  ["eslint(no-underscore-dangle)", "Rename it without the underscore."],
  [
    "eslint(no-unmodified-loop-condition)",
    "Change the value inside the loop, or use an if.",
  ],
  [
    "eslint(no-unsafe-optional-chaining)",
    "Handle the missing value before you use the result.",
  ],
  ["eslint(no-unsafe-finally)", "Move this out of finally. It hides errors."],
  ["import(no-default-export)", "Export it by name."],
  ["import(no-nodejs-modules)", NO_SIDE_EFFECTS],
  ["eslint(no-restricted-globals)", NO_SIDE_EFFECTS],
]);
