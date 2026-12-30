// ESLint rule `design-tokens/no-raw-colour`: every colour in a component must
// come from design-system/tokens.json, through a token class such as
// `bg-surface` or a `var(--color-*)` variable. The rule reports string and
// template literals that hold a raw colour, so `npm run lint` fails on them.
// docs/design-system-usage.md ("What not to write") lists the same cases.

// Tailwind's default palette still compiles beside the tokens, so its classes
// are raw colours too.
const PALETTE =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|" +
  "teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";

// Tailwind utilities that take a colour after the prefix.
const COLOUR_UTILITY =
  "bg|text|border(?:-[xytrblse])?|ring-offset|ring|outline|fill|stroke|" +
  "divide|from|via|to|shadow|decoration|accent|caret|placeholder";

// CSS named colours (CSS Color 4). currentColor, transparent and the CSS-wide
// keywords are allowed, so they are not listed.
const NAMED = new Set(
  (
    "aliceblue antiquewhite aqua aquamarine azure beige bisque black " +
    "blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse " +
    "chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan " +
    "darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta " +
    "darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen " +
    "darkslateblue darkslategray darkslategrey darkturquoise darkviolet " +
    "deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite " +
    "forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green " +
    "greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender " +
    "lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan " +
    "lightgoldenrodyellow lightgray lightgreen lightgrey lightpink " +
    "lightsalmon lightseagreen lightskyblue lightslategray lightslategrey " +
    "lightsteelblue lightyellow lime limegreen linen magenta maroon " +
    "mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen " +
    "mediumslateblue mediumspringgreen mediumturquoise mediumvioletred " +
    "midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive " +
    "olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise " +
    "palevioletred papayawhip peachpuff peru pink plum powderblue purple " +
    "rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown " +
    "seagreen seashell sienna silver skyblue slateblue slategray slategrey " +
    "snow springgreen steelblue tan teal thistle tomato turquoise violet " +
    "wheat white whitesmoke yellow yellowgreen"
  ).split(" "),
);

// Style properties and SVG attributes whose value is a colour.
const COLOUR_PROPERTY =
  /^(?:color|fill|stroke|stopColor|floodColor|lightingColor|background|backgroundColor|border(?:Top|Right|Bottom|Left|Block|Inline)?(?:Start|End)?Color|border|outline|outlineColor|caretColor|accentColor|textDecorationColor|textDecoration|columnRuleColor|boxShadow|textShadow)$/;

const CHECKS = [
  {
    pattern: /(?<![\w&])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])/gi,
    reason: "hex colour",
  },
  {
    pattern:
      /(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\(/gi,
    reason: "colour function",
  },
  {
    pattern: new RegExp(
      "(?<![\\w-])(?:[\\w-]+:)*-?(?:" +
        COLOUR_UTILITY +
        ")-(?:(?:" +
        PALETTE +
        ")-\\d{2,3}|white|black)(?:\\/\\d+)?(?![\\w-])",
      "g",
    ),
    reason: "Tailwind palette class",
  },
  {
    pattern: new RegExp(
      "(?<![\\w-])(?:[\\w-]+:)*-?(?:" + COLOUR_UTILITY + ")-\\[color:",
      "g",
    ),
    reason: "arbitrary colour class",
  },
  {
    pattern:
      /(?<![\w-])(?:[\w-]+:)*\[(?:color|fill|stroke|background(?:-color)?|border(?:-[a-z]+)?-color|outline-color|caret-color|accent-color|text-decoration-color):/g,
    reason: "arbitrary colour property",
  },
];

function namedIn(value) {
  return value
    .toLowerCase()
    .split(/[^a-z]+/)
    .find((word) => NAMED.has(word));
}

/**
 * Raw colours in one string. `tokens` is the set of colour token names, used
 * to catch arbitrary named values (`bg-[red]`) and opacity modifiers on token
 * classes (`bg-primary/10`), which generate no CSS for the token variables.
 */
export function rawColours(text, tokens = new Set()) {
  const found = [];
  for (const { pattern, reason } of CHECKS) {
    for (const match of text.matchAll(pattern)) {
      found.push({ index: match.index, value: match[0], reason });
    }
  }
  const arbitrary = new RegExp(
    "(?<![\\w-])(?:[\\w-]+:)*-?(?:" + COLOUR_UTILITY + ")-\\[([a-z]+)\\]",
    "gi",
  );
  for (const match of text.matchAll(arbitrary)) {
    if (NAMED.has(match[1].toLowerCase())) {
      found.push({
        index: match.index,
        value: match[0],
        reason: "arbitrary colour class",
      });
    }
  }
  const modifier = new RegExp(
    "(?<![\\w-])(?:[\\w-]+:)*-?(?:" +
      COLOUR_UTILITY +
      ")-([a-z][a-z0-9-]*)\\/(?:\\d+|\\[[^\\]]*\\])(?![\\w-])",
    "g",
  );
  for (const match of text.matchAll(modifier)) {
    if (tokens.has(match[1])) {
      found.push({
        index: match.index,
        value: match[0],
        reason: "opacity modifier on a colour token",
      });
    }
  }
  return found.sort((a, b) => a.index - b.index);
}

function propertyName(node) {
  if (node.type === "Property" && !node.computed) {
    if (node.key.type === "Identifier") return node.key.name;
    if (node.key.type === "Literal") return String(node.key.value);
  }
  if (node.type === "JSXAttribute" && node.name.type === "JSXIdentifier") {
    return node.name.name;
  }
  return null;
}

const rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow raw colours in components; use a design token instead",
    },
    schema: [
      {
        type: "object",
        properties: {
          tokens: { type: "array", items: { type: "string" } },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      raw: "{{reason}} `{{value}}` is not a design token. Use a token class such as `bg-surface` or `var(--color-*)`; see docs/design-system-usage.md.",
    },
  },
  create(context) {
    const tokens = new Set(context.options[0]?.tokens ?? []);

    function report(node, value, reason) {
      context.report({ node, messageId: "raw", data: { reason, value } });
    }

    function check(node, text) {
      for (const hit of rawColours(text, tokens)) {
        report(node, hit.value, hit.reason);
      }
      // A named colour is raw only where a colour is expected: a style
      // property or a colour attribute such as fill="red".
      const parent =
        node.parent?.type === "JSXExpressionContainer"
          ? node.parent.parent
          : node.parent?.type === "TemplateLiteral"
            ? node.parent.parent
            : node.parent;
      const name = parent && propertyName(parent);
      const isValue =
        parent?.type === "JSXAttribute" ||
        (parent?.type === "Property" && parent.value === node) ||
        (parent?.type === "Property" && parent.value === node.parent);
      if (name && isValue && COLOUR_PROPERTY.test(name)) {
        const named = namedIn(text);
        if (named) report(node, named, "named colour");
      }
    }

    return {
      Literal(node) {
        if (typeof node.value === "string") check(node, node.value);
      },
      TemplateElement(node) {
        check(node, node.value.cooked ?? node.value.raw);
      },
    };
  },
};

const plugin = { rules: { "no-raw-colour": rule } };
export default plugin;
