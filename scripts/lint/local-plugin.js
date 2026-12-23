// Ported from letshyre-frontends' ESLint rules (no-class-constants, better-tailwindcss's
// restricted classes and logical properties, i18next/no-literal-string), since oxlint has none.

const CLASS_TOKEN = /^[!\w:\-[\]/.%#()_,&>*@=']+$/;
const HAS_UTILITY = /[-:]/;

const looksLikeClassList = (value) => {
  const tokens = value.trim().split(/\s+/);
  if (tokens.length < 3) return false;
  if (!tokens.every((t) => CLASS_TOKEN.test(t))) return false;
  return tokens.filter((t) => HAS_UTILITY.test(t)).length >= 2;
};

const STORED_IN = new Set([
  "VariableDeclarator",
  "Property",
  "PropertyDefinition",
  "ReturnStatement",
  "ArrayExpression",
  "AssignmentExpression",
  "ArrowFunctionExpression",
]);

const isInlineUse = (node) => {
  let stored = false;
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.type === "JSXAttribute") return true;
    if (STORED_IN.has(parent.type)) stored = true;
  }
  return !stored;
};

const stringValue = (node) => {
  if (node.type === "Literal") return typeof node.value === "string" ? node.value : undefined;
  if (node.type === "TemplateLiteral" && node.expressions.length === 0) {
    return node.quasis[0]?.value.cooked ?? undefined;
  }
  return undefined;
};

const onStrings = (check) => ({
  Literal: (node) => check(node, stringValue(node)),
  TemplateLiteral: (node) => check(node, stringValue(node)),
});

const noClassConstants = {
  meta: {
    type: "suggestion",
    messages: {
      inline:
        "Put Tailwind classes inline on the element. Extract a component if the markup repeats.",
    },
    schema: [],
  },
  create: (context) =>
    onStrings((node, value) => {
      if (value && looksLikeClassList(value) && !isInlineUse(node)) {
        context.report({ node, messageId: "inline" });
      }
    }),
};

const CLASS_CALLS = new Set(["cn", "cva", "clsx"]);

const isClassString = (node) => {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.type === "JSXAttribute") return parent.name.name === "className";
    if (parent.type === "CallExpression" && CLASS_CALLS.has(parent.callee.name)) return true;
  }
  return false;
};

const PALETTE =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|black|white";
const COLOR_UTILITIES =
  "bg|text|border(?:-[xytrblse])?|ring|ring-offset|outline|fill|stroke|decoration|divide|placeholder|caret|accent|shadow|inset-shadow|drop-shadow|from|via|to";
const VARIANT = "^(?:.*:)?";

const RESTRICTED = [
  {
    pattern: new RegExp(`${VARIANT}(?:${COLOR_UTILITIES})-(?:${PALETTE})(?:-\\d+)?(?:/\\d+)?$`),
    message: "Use a theme token instead of a palette colour.",
  },
  {
    pattern: new RegExp(
      `${VARIANT}[\\w-]+-\\[(?:#|rgba?\\(|hsla?\\(|oklch\\(|oklab\\(|color-mix\\()`,
    ),
    message: "Use a theme token instead of an arbitrary colour.",
  },
  {
    pattern: new RegExp(
      `${VARIANT}-?(?:(?:scroll-)?[mp][lr]|left|right|border-[lr]|rounded-(?:[lr]|tl|tr|bl|br))(?:-|$)|${VARIANT}(?:text|float|clear)-(?:left|right)$`,
    ),
    message:
      "Use a logical class (ms-, pe-, start-, text-start, border-s, rounded-s) so RTL mirrors.",
  },
  {
    pattern: new RegExp(`${VARIANT}text-(?:(?:lg|\\d?xl)(?:/.+)?|\\[[\\d.]+(?:px|rem)\\])$`),
    message: "Use a size from the type scale in app.css.",
  },
  {
    pattern: new RegExp(`${VARIANT}font-(?:bold|extrabold|black)$`),
    message: "The heaviest weight is font-semibold.",
  },
  {
    pattern: new RegExp(`${VARIANT}tabular-nums$`),
    message: "Use font-figures, which keeps : and . at their own width.",
  },
];

const restrictedClasses = {
  meta: { type: "problem", schema: [] },
  create: (context) =>
    onStrings((node, value) => {
      if (!value || !isClassString(node)) return;
      for (const token of value.trim().split(/\s+/)) {
        const rule = RESTRICTED.find(({ pattern }) => pattern.test(token));
        if (rule) context.report({ node, message: `${token}: ${rule.message}` });
      }
    }),
};

const TEXT_ATTRIBUTES = new Set(["aria-label", "aria-description", "title", "placeholder", "alt"]);
const HAS_LETTER = /\p{L}/u;
// Product names are not translated.
const BRAND = new Set(["LetsHyre", "LetsHyre Secure Interview"]);
const isCopy = (text) => HAS_LETTER.test(text) && !BRAND.has(text.trim());

const noLiteralString = {
  meta: {
    type: "problem",
    messages: { literal: "Put copy in the locale files and read it with t()." },
    schema: [],
  },
  create: (context) => ({
    JSXText: (node) => {
      if (isCopy(node.value)) context.report({ node, messageId: "literal" });
    },
    JSXAttribute: (node) => {
      if (!TEXT_ATTRIBUTES.has(node.name.name)) return;
      const value = node.value && stringValue(node.value);
      if (value && isCopy(value)) context.report({ node, messageId: "literal" });
    },
  }),
};

const CONTROLS = new Set(["button", "input", "select", "textarea", "table"]);

const noBareControls = {
  meta: {
    type: "problem",
    messages: { bare: "Use the shadcn component in components/ui." },
    schema: [],
  },
  create: (context) => ({
    JSXOpeningElement: (node) => {
      if (CONTROLS.has(node.name.name)) context.report({ node, messageId: "bare" });
    },
  }),
};

export default {
  meta: { name: "local" },
  rules: {
    "no-class-constants": noClassConstants,
    "restricted-classes": restrictedClasses,
    "no-literal-string": noLiteralString,
    "no-bare-controls": noBareControls,
  },
};
