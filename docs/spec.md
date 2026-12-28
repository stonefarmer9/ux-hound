# UX Hound: Specification

**Status:** Draft 1, 28 December 2026
**Owner:** Georges Le Vaillant
**Name:** UX Hound, for now. The command and package are `ux-hound`; check npm availability before release.
**Type:** Open source and portfolio project. Not for sale.

## 1. Summary

A local developer tool that finds user experience issues in a web app, traces each one to its cause in the source code, suggests a fix, and scores the experience against configurable metrics.

Two things set it apart:

1. **Root cause tracing.** It aims to say "this component swallows the error here", not only "this form gives no feedback".
2. **A cognitive friction score.** It estimates how hard a page makes the user think, with evidence for every point lost.

## 2. Goals and non-goals

### Goals

- Produce a useful report from one command, with no account or API key.
- Back every finding with evidence, a severity and a confidence.
- Trace findings to a component and file when source is available.
- Let teams change metrics, weights and thresholds in a config file.
- Publish the tool's own accuracy against a known test app.

### Non-goals

- Hosting, accounts, billing or telemetry.
- Replacing user research. The tool flags likely friction; it does not prove what users feel.
- Analytics or session replay analysis.
- Applying fixes automatically. v1 suggests; the developer decides.

## 3. Users

All users read the same findings. Only the presentation differs.

| User | Needs | Served in |
|---|---|---|
| Frontend developer (primary) | File, line, cause, suggested patch | v1 |
| Designer | Annotated screenshots, layout and motion findings | v1 report, v2 UI |
| Product owner | Priorities, scores, trends | v2 |
| Agency auditing a site | Shareable report without source access | v1 report, URL-only mode |

## 4. Scope

### v1

- Web apps by URL, in the user's default browser or the closest engine to it (decision 0006)
- Optional source tracing for React and TypeScript projects
- CLI, JSON findings and a static HTML report
- The 13 UX rules in section 7, plus speed and accessibility checks
- Opt-in LLM text review
- Configurable metrics
- Demo app and published accuracy results

### v2

- Local UI for browsing findings, editing metrics and comparing runs
- CI integration with pull request comments and regression thresholds
- Shopify theme tracing (section 9.1)
- Consistency rules (friction cause 8) and memory load rules (cause 10)

### Later

- Role-specific views and exports
- Other frameworks
- Mobile apps and real-device testing
- Browser extension that flags issues while the user browses (see decision 0001)

## 5. How it runs

```bash
# URL only: issues, evidence, general fixes
npx ux-hound http://localhost:3000

# With source: adds root cause and suggested patches
npx ux-hound http://localhost:3000 --source ./src

# With LLM text review
npx ux-hound http://localhost:3000 --llm
```

| Mode | Issues | Scores | General fix | Root cause and patch |
|---|---|---|---|---|
| URL only | Yes | Yes | Yes | No |
| URL and source | Yes | Yes | Yes | Yes |

Source without a running URL is out of scope for v1. Layout, motion and feedback can only be judged reliably once rendered.

### Journeys

By default the tool audits the given page. Users can define journeys in config, and the tool audits each step.

**Safety:** journeys can submit forms and change data. The docs must tell users to run them against a local or test environment, and the default run must never submit a form.

## 6. Cognitive friction model

### 6.1 Causes

This is a working list drawn from established UX principles. It is **not** a researched ranking, and the docs must say so. Specific citations need to be checked and added before release.

| # | Cause | Principle to cite | Detection | Version |
|---|---|---|---|---|
| 1 | Too many competing choices | Hick's law | Rules | v1 |
| 2 | Weak hierarchy or no clear main action | Visual hierarchy | Rules | v1 |
| 3 | Crowding and too little whitespace | Gestalt proximity | Rules | v1 |
| 4 | Misalignment and inconsistent spacing | Gestalt continuity | Rules | v1 |
| 5 | Unclear grouping of related items | Gestalt proximity, common region | Rules | v1 |
| 6 | Dense or jargon-heavy text | Plain language guidance | Rules and LLM | v1 |
| 7 | Missing feedback after an action | Nielsen: visibility of system status | Rules | v1 |
| 8 | Inconsistent patterns or labels | Nielsen: consistency and standards | Rules and LLM | v2 |
| 9 | Distracting or janky motion | WCAG guidance on motion | Rules | v1 |
| 10 | Long forms and memory load | Nielsen: recognition rather than recall | Rules | v2 |

### 6.2 Severity and confidence

These are separate and never merged into one number in the report.

- **Severity:** how much the issue hurts the user. `low`, `medium`, `high`, `critical`.
- **Confidence:** how sure the tool is that the issue is real. 0 to 1.

Rules set confidence from how directly they measured the problem. LLM findings are capped at 0.7, because the model's judgement can vary between runs.

**Accuracy comes first.** Check everything, but only claim what we can prove. A check prone to false alarms gets more accurate, not dropped.

- 0.8 and above: reported, and counts towards scores
- 0.5 to 0.8: "worth a look". Kept apart, and never affects scores
- Below 0.5: dropped

LLM findings never reach 0.8, so they always have their own marked section.

## 7. v1 rules

Thresholds are starting points, tuned on our own fixtures and never on the demo app, because that would make its accuracy results meaningless. All are configurable.

| ID | Checks | Initial threshold | Cause |
|---|---|---|---|
| `layout/column-alignment` | Left, centre and right edges that nearly line up | 1 to 6px off a line shared by three | 4 |
| `layout/row-alignment` | Things side by side that don't sit level | 1 to 6px off a line shared by three | 4 |
| `layout/icon-alignment` | Icons whose drawing is off centre, whatever their box says | 1px and 5% of the icon | 4 |
| `layout/spacing-consistency` | Gaps between repeated siblings | Differ by more than 4px | 4 |
| `layout/group-proximity` | Gaps inside a group against gaps between groups | Inner gap at least as large as outer gap | 5 |
| `layout/crowding` | Share of viewport filled, and gaps between interactive elements | Tune on fixtures | 3 |
| `layout/blocked-content` | Banners, pop-ups and chat widgets covering things people can use | Covers any interactive element | 1 |
| `choice/competing-actions` | Primary-styled actions in one viewport | More than 1 | 1, 2 |
| `motion/smoothness` | Dropped frames and layout shift while scrolling | Tune per device profile | 9 |
| `motion/load` | Amount of movement, sideways entrances, scroll hijacking | Tune on fixtures | 9 |
| `motion/reduced-motion` | Whether motion drops under `prefers-reduced-motion` | Any large movement remains | 9 |
| `feedback/missing-state` | Visible response after an action, including failed requests | No change within 1 second | 7 |
| `text/readability` | Reading level and sentence length | Configurable target level | 6 |

Speed and accessibility have their own checks and metrics, and do not count towards these 13 rules. The aim is that nobody has to run Lighthouse separately for them:

- **Speed:** first paint, main content paint, blocked time, layout shift, and slow requests and images, each traced to what caused it. We don't report Time to Interactive, because Lighthouse has retired it. Blocked time covers the same worry.
- **Carousels:** how long each slide takes to appear, and what held it up.
- **Accessibility:** axe-core.

### 7.1 Layout

Large offsets are usually deliberate, so alignment looks for near misses. The rules compare rendered bounding boxes, not CSS values. Overlapping, hidden and absolutely positioned decorative elements are excluded.

A cookie banner that covers something people need is a finding, because they must deal with it before doing what they came for. The fix is a banner that leaves the page usable, never removing a choice the law requires. UX Hound never accepts or rejects one.

### 7.2 Motion

Motion has two separate measures:

- **Smoothness:** does it run without dropped frames or layout shift?
- **Load:** how much is moving, and does it get in the way?

A perfectly smooth animation can still be exhausting, so a good smoothness result never cancels a poor load result.

### 7.3 Devices

By default UX Hound uses the screen it is running on, at the machine's own speed. Users can also choose from three profiles: desktop, mid-range phone and low-end phone. Each combines a viewport with CPU throttling. Every profile result must be labelled **simulated**, because throttled Chromium is not a real phone and says nothing about Safari on iOS.

### 7.4 Text

Plain sentiment analysis is not used, since positive copy can still confuse people. The optional LLM review checks:

- Jargon for the configured audience
- Error messages that blame the user or give no next step
- Vague button and link labels
- Fit with the configured tone of voice

## 8. Metrics and scoring

| Metric | Source | Default weight |
|---|---|---|
| Cognitive friction | Causes in section 6, excluding motion | 30 |
| Accessibility | axe-core | 25 |
| Motion | Motion rules | 15 |
| Performance | Browser timings | 15 |
| Task effort | Steps and inputs per journey | 15 |

The earlier metrics "feedback and states" and "clarity" are now causes inside cognitive friction. "Consistency" joins it in v2.

### Rules for scoring

1. Each metric starts at 100 and loses points for findings, weighted by severity and confidence.
2. **Motion is counted once.** The cognitive friction score shown on its own includes motion as cause 9. The overall score uses the version without motion, because motion already has its own weight. The report shows both and explains the difference.
3. Metrics that could not be measured are shown as "Not measured" and their weight is shared among the rest. They never score 0 or 100.
4. Metric scores appear above the overall score, which can be turned off.
5. Rule-based scores should be repeatable. Timing-based rules run several times and use the median.
6. LLM findings are marked, and the report shows scores with and without them.

### Example config

```ts
import { defineConfig } from 'ux-hound';

export default defineConfig({
  url: 'http://localhost:3000',
  source: './src',
  metrics: {
    cognitiveFriction: { weight: 30 },
    accessibility: { weight: 25 },
    motion: { weight: 15 },
    performance: { weight: 15 },
    taskEffort: { weight: 15 },
  },
  rules: {
    'layout/column-alignment': { minOffPx: 1, maxOffPx: 6 },
    'choice/competing-actions': { maxPrimary: 1 },
    'motion/load': 'off',
  },
  text: {
    audience: 'General public',
    tone: 'Friendly, plain, calm',
  },
  journeys: [
    { name: 'Sign up', file: './journeys/sign-up.ts' },
  ],
});
```

## 9. Root cause tracing

This is the riskiest part of the project and should be proved first.

1. A rule reports a finding against a DOM element.
2. The tool maps that element to a source location.
3. It reads that component and the styles or handlers related to the finding.
4. It reports a cause, a confidence and a suggested change.

**Mapping approach:** a development-only build plugin adds source locations to rendered elements. Relying on React internals is fragile: React 19 removed the `_debugSource` field that older tools used. Start with a Vite plugin (decision 0004).

**Fallback:** without the plugin, search source for matching text, test IDs and class names, and lower the confidence.

**Cause types in v1:**

- Style value on the element or its parent
- Missing loading, error or empty state
- Unhandled or swallowed error
- Animation set up without a reduced-motion option

If no cause reaches the confidence threshold, the report says "Cause not found". It must never guess.

### 9.1 Platform adapters

The tracer is an interface with one adapter per platform. React with Vite is the only adapter in v1, but nothing outside the tracer may assume React.

**Shopify in v1:** any storefront can be audited by URL, because the rules only need the rendered page. There is no root cause.

**Shopify in v2:** a Liquid adapter links rendered sections back to theme files. Points to design for:

- Shopify wraps rendered sections in elements with `shopify-section` IDs, which gives a route back to the section file.
- An issue can come from a theme file, a merchant's theme setting, or an installed app. The finding must say which, because only the first is fixed in code.
- Hosted checkout is outside the theme, so it is reported without a cause.
- Development stores can be password protected, so journeys need a way to get past that page.

These points need checking against current Shopify documentation before the adapter is built.

## 10. Findings format

Everything reads this format, so it is versioned from the start and validated with Zod. This sketch shows the fields. In code, the type is derived from the Zod schema.

```ts
type Finding = {
  schemaVersion: 1;
  id: string;              // stable between runs, for comparison
  ruleId: string;
  metric: MetricId;
  frictionCause?: number;  // 1 to 10
  title: string;
  description: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  confidence: number;      // 0 to 1
  origin: 'rule' | 'llm';
  location: {
    url: string;
    selector: string;
    journey?: string;
    step?: number;
    device: string;
    simulated: boolean;
  };
  evidence: {
    screenshot?: string;
    measurements?: Record<string, number | string>;
  };
  cause?: {
    file: string;
    line: number;
    component?: string;
    explanation: string;
    confidence: number;
  };
  fix: {
    summary: string;
    patch?: string;
  };
};
```

## 11. Architecture

```text
CLI ──┐
      ├──> Engine ──> Findings (JSON) ──> HTML report
UI ───┘      │                       └──> CI output (v2)
(v2)         │
             ├── Collector   explores the live site and records it
             ├── Rules       turn the recording into findings
             ├── Tracer      links findings to source
             └── Scorer      turns findings into scores
```

- "Engine" means the collector, rules, tracer and scorer together. It is not a package of its own.
- The engine knows nothing about the CLI, UI or report.
- Rules are plain functions over captured data. They never drive the browser, so they can be unit tested without one.
- Finding problems is success, so the command only fails if it couldn't do its job. If one rule breaks, the others still run and the output says which one didn't.
- Interactions such as clicking and scrolling belong to the collector.
- Users choose their own LLM. Providers sit behind a small interface, and nothing outside it knows which one is in use. Claude comes first because it is what we test with, not because it is the default.

### Rule interface

```ts
type Rule = {
  id: string;
  name: string;
  check: (recording: Recording) => Finding[];
};

// Options are given when the rule is made, so every rule has the same type.
const rule = columnAlignment({ minOffPx: 1, maxOffPx: 6 });
```

### Packages

See decisions 0002 and 0004 for what each package may import.

```text
packages/
  core/       types, schemas, scoring
  rules/      built-in rules
  collector/  explores and records the live site
  tracer/     source mapping and cause analysis
  vite/       development plugin
  cli/        wires the packages together
  report/     static React report
```

### Stack

TypeScript, Playwright, axe-core, Zod, React (report and UI), Vitest.

## 12. Privacy

- Everything runs locally and nothing is sent anywhere by default.
- `--llm` is opt-in and uses the provider the user has configured. There is no default. Any API key is the user's own, read from an environment variable, and a model running locally needs none.
- Before the first LLM call, the CLI states what will be sent and to which provider.
- The v1 LLM review sends visible page text only, not source code.
- Screenshots and reports may contain personal data, so the output folder should be added to `.gitignore`.

## 13. Report

One HTML file that opens without a server. In order:

1. Metric scores, then the overall score
2. The top five issues to fix
3. All findings, filterable by metric, severity, confidence and page
4. For each finding: annotated screenshot, evidence, cause, fix
5. "Worth a look" findings, which we are less sure of
6. What was not measured, and why

The report must pass the tool's own checks.

## 14. Measuring accuracy

The demo app (`hollowmere-store`, a React shop with 208 products) is a separate project, so agents building the tool don't see the answers. It contains 10 planted issues, covering 10 of the 13 v1 rules. They are listed in an answer key kept outside both projects, which neither the tool nor the agents may read, along with clean pages that should produce no findings. A benchmark command, run by hand, scores the tool against it. Results stay in the ignored `results/` folder until launch, when we publish:

- **Found:** share of planted issues detected
- **Correct:** share of reported issues that are real
- **Traced:** share of detected issues linked to the right file

A second, hidden set of planted issues is needed before release, to catch rules that only fit the first set.

| Measure | v1 target |
|---|---|
| Found | 80% |
| Correct | 95% |
| Traced to the right file | 70% |

"Correct" has the highest target because false positives cost trust fastest. Results on a demo app will flatter the tool, so also test at least three unrelated open source apps by hand before release and publish what went wrong.

## 15. Milestones

See [the build plan](plan.md).

## 16. Risks

| Risk | Response |
|---|---|
| Too many false positives | High "correct" target, confidence threshold, easy rule switches |
| Tracing is unreliable | Prove it first; say "Cause not found" instead of guessing |
| Scores look more scientific than they are | Show evidence, document the method, state the limits |
| Timing results vary between machines | Repeat runs, use the median, warn against comparing machines |
| Scope grows and nothing ships | v1 stays at 13 UX rules; new ideas go to v2 |

## 17. Open questions

1. Is UX Hound the final name, and is `ux-hound` free on npm?
2. Which open source apps should be used for the manual accuracy test?
