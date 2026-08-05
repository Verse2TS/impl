// The Verse lexer. It turns source text into a flat token stream.
//
// The lexer resolves indentation into synthetic `BlockStart`,
// `BlockEnd`, and `Newline` tokens. It strips comments as trivia.
// It splits interpolated strings into `StringPart`,
// `InterpolationStart`, and `InterpolationEnd` tokens around the
// ordinary tokens of each embedded expression.
//
// See `docs/ROADMAP.md` milestone M1 and the tests in `test/lexer/`
// for the exact contract this module must satisfy.

import { KEYWORDS, type Token, type TokenKind } from "./token.ts";

/** Two-character operators, checked before any one-character operator. */
const TWO_CHAR_OPERATORS: ReadonlyArray<[string, TokenKind]> = [
  [":=", "ColonEquals"],
  ["<>", "NotEquals"],
  ["<=", "LessEquals"],
  [">=", "GreaterEquals"],
  ["+=", "PlusEquals"],
  ["-=", "MinusEquals"],
  ["*=", "StarEquals"],
  ["/=", "SlashEquals"],
  ["->", "Arrow"],
  ["=>", "FatArrow"],
  ["..", "DotDot"],
];

/** One-character operators and punctuation marks. */
const ONE_CHAR_OPERATORS: Readonly<Record<string, TokenKind>> = {
  ":": "Colon",
  "=": "Equals",
  "<": "Less",
  ">": "Greater",
  "+": "Plus",
  "-": "Minus",
  "*": "Star",
  "/": "Slash",
  "?": "Question",
  "^": "Caret",
  "@": "At",
  ".": "Dot",
  ",": "Comma",
  ";": "Semicolon",
  "(": "LParen",
  ")": "RParen",
  "[": "LBracket",
  "]": "RBracket",
  "{": "LBrace",
  "}": "RBrace",
};

function isDigit(char: string | undefined): boolean {
  return char !== undefined && char >= "0" && char <= "9";
}

function isHexDigit(char: string | undefined): boolean {
  return (
    isDigit(char) ||
    (char !== undefined && char >= "a" && char <= "f") ||
    (char !== undefined && char >= "A" && char <= "F")
  );
}

function isIdentifierStart(char: string | undefined): boolean {
  return (
    char !== undefined &&
    ((char >= "a" && char <= "z") ||
      (char >= "A" && char <= "Z") ||
      char === "_")
  );
}

function isIdentifierPart(char: string | undefined): boolean {
  return isIdentifierStart(char) || isDigit(char);
}

/**
 * Scans a Verse source string and produces its token stream.
 *
 * @param source The full Verse source text.
 * @returns The tokens, ending with one `EOF` token.
 */
export function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  const length = source.length;

  let pos = 0;
  let line = 1;
  let column = 1;

  // The suppress depth counts open `(` and `[`, minus closed ones.
  // It also counts a `{` that opens while already suppressed, so
  // brackets fully suppress indentation tracking, even around any
  // braces nested inside them. Indentation tracking is active only
  // while this is zero.
  let suppressDepth = 0;

  // The indentation stack of the current active region: the
  // top-level region, or an open brace region. It starts empty; the
  // first real line of input in the region sets the baseline width.
  let indentStack: number[] = [0];
  let baselineSet = false;

  // Saved indentation state for each open brace region, outermost
  // first. A `{` that starts a new region pushes the current state
  // here and resets `indentStack`/`baselineSet` for its own body. A
  // `}` that closes a region pops the saved state back.
  const braceFrames: Array<{ indentStack: number[]; baselineSet: boolean }> = [];

  // True when the next real token starts a physical line and must
  // be compared against the indentation stack. Blank lines and
  // comment-only lines leave this flag untouched, so they do not
  // affect the indentation stack.
  let atLineStart = true;

  function current(): string | undefined {
    return pos < length ? source[pos] : undefined;
  }

  function peek(offset: number): string | undefined {
    const index = pos + offset;
    return index < length ? source[index] : undefined;
  }

  function advance(): void {
    const char = source[pos];
    pos += 1;
    if (char === "\n") {
      line += 1;
      column = 1;
    } else {
      column += 1;
    }
  }

  function push(kind: TokenKind, text: string, startLine: number, startColumn: number): void {
    if (kind === "RBrace" && suppressDepth === 0 && braceFrames.length > 0) {
      // Close any synthetic blocks still open in this brace region
      // before the "}" token itself, so the parser sees them close
      // in the right order. The region's own baseline (index 0)
      // does not get a BlockEnd; nothing opened it with BlockStart.
      while (indentStack.length > 1) {
        indentStack.pop();
        tokens.push({ kind: "BlockEnd", text: "", line: startLine, column: startColumn });
      }
      const saved = braceFrames.pop();
      if (saved !== undefined) {
        indentStack = saved.indentStack;
        baselineSet = saved.baselineSet;
      }
      tokens.push({ kind, text, line: startLine, column: startColumn });
      return;
    }

    tokens.push({ kind, text, line: startLine, column: startColumn });

    if (kind === "LParen" || kind === "LBracket") {
      suppressDepth += 1;
    } else if (kind === "RParen" || kind === "RBracket") {
      suppressDepth -= 1;
    } else if (kind === "LBrace") {
      if (suppressDepth > 0) {
        // A brace nested inside brackets stays fully suppressed.
        suppressDepth += 1;
      } else {
        // Start a new indentation region for the brace body.
        braceFrames.push({ indentStack, baselineSet });
        indentStack = [];
        baselineSet = false;
      }
    } else if (kind === "RBrace") {
      // Reached only when suppressDepth > 0: a suppressed brace closes.
      suppressDepth -= 1;
    }
  }

  /** Skips a `#` line comment. It does not consume the newline. */
  function skipLineComment(): void {
    while (pos < length && current() !== "\n") {
      advance();
    }
  }

  /** Skips a `<# ... #>` block comment. Block comments nest. */
  function skipBlockComment(): void {
    advance(); // "<"
    advance(); // "#"
    let depth = 1;
    while (pos < length && depth > 0) {
      if (current() === "<" && peek(1) === "#") {
        advance();
        advance();
        depth += 1;
      } else if (current() === "#" && peek(1) === ">") {
        advance();
        advance();
        depth -= 1;
      } else {
        advance();
      }
    }
  }

  /** Scans a number literal: an integer, a hex integer, or a float. */
  function scanNumber(): void {
    const startLine = line;
    const startColumn = column;
    const start = pos;
    let isFloat = false;

    if (current() === "0" && (peek(1) === "o" || peek(1) === "O")) {
      // A `char` code point: `0o` followed by exactly two hex
      // digits, one byte. Example: `0o65` is `'e'`.
      const startLine2 = line;
      const startColumn2 = column;
      advance();
      advance();
      let hex = "";
      while (hex.length < 2 && isHexDigit(current())) {
        hex += current();
        advance();
      }
      const codePoint = Number.parseInt(hex, 16);
      push("Char", String.fromCodePoint(codePoint), startLine2, startColumn2);
      return;
    }
    if (current() === "0" && (peek(1) === "u" || peek(1) === "U")) {
      // A `char32` code point: `0u` followed by up to six hex
      // digits, a full Unicode code point. Example: `0u00E9` is
      // `'é'`.
      const startLine2 = line;
      const startColumn2 = column;
      advance();
      advance();
      let hex = "";
      while (hex.length < 6 && isHexDigit(current())) {
        hex += current();
        advance();
      }
      const codePoint = Number.parseInt(hex, 16);
      push("Char", String.fromCodePoint(codePoint), startLine2, startColumn2);
      return;
    }
    if (current() === "0" && (peek(1) === "x" || peek(1) === "X")) {
      advance();
      advance();
      while (isHexDigit(current())) {
        advance();
      }
    } else {
      while (isDigit(current())) {
        advance();
      }
      if (current() === "." && isDigit(peek(1))) {
        isFloat = true;
        advance();
        while (isDigit(current())) {
          advance();
        }
      }
      if (current() === "e" || current() === "E") {
        const signOffset = peek(1) === "+" || peek(1) === "-" ? 2 : 1;
        if (isDigit(peek(signOffset))) {
          isFloat = true;
          advance();
          if (current() === "+" || current() === "-") {
            advance();
          }
          while (isDigit(current())) {
            advance();
          }
        }
      }
      if (
        current() === "f" &&
        (peek(1) === "6" || peek(1) === "3") &&
        (peek(2) === "4" || peek(2) === "2")
      ) {
        isFloat = true;
        advance();
        advance();
        advance();
      }
    }

    const text = source.slice(start, pos);
    push(isFloat ? "Float" : "Int", text, startLine, startColumn);
  }

  /** Scans a `'...'` char literal. Escapes stay raw, not decoded. */
  function scanChar(): void {
    const startLine = line;
    const startColumn = column;
    advance(); // opening quote
    const contentStart = pos;
    while (pos < length && current() !== "'") {
      if (current() === "\\") {
        advance();
        if (pos < length) {
          advance();
        }
      } else {
        advance();
      }
    }
    const text = source.slice(contentStart, pos);
    if (pos < length) {
      advance(); // closing quote
    }
    push("Char", text, startLine, startColumn);
  }

  /**
   * Scans a `"..."` string literal.
   *
   * A plain string with no `{...}` interpolation produces one
   * `String` token. A string with interpolation produces a
   * `StringPart` / `InterpolationStart` / ... / `InterpolationEnd`
   * / `StringPart` sequence, one `StringPart` before and after each
   * interpolated expression.
   */
  function scanString(): void {
    const startLine = line;
    const startColumn = column;
    advance(); // opening quote

    let hasInterpolation = false;

    for (;;) {
      const fragmentLine = line;
      const fragmentColumn = column;
      const fragmentStart = pos;

      while (pos < length && current() !== '"' && current() !== "{") {
        if (current() === "\\") {
          advance();
          if (pos < length) {
            advance();
          }
        } else {
          advance();
        }
      }
      const fragmentText = source.slice(fragmentStart, pos);

      if (current() === "{") {
        hasInterpolation = true;
        push("StringPart", fragmentText, fragmentLine, fragmentColumn);
        const braceLine = line;
        const braceColumn = column;
        tokens.push({
          kind: "InterpolationStart",
          text: "{",
          line: braceLine,
          column: braceColumn,
        });
        advance(); // "{"
        scanInterpolationBody();
        continue;
      }

      // Reached the closing quote, or ran out of input.
      if (hasInterpolation) {
        push("StringPart", fragmentText, fragmentLine, fragmentColumn);
      } else {
        push("String", fragmentText, startLine, startColumn);
      }
      if (pos < length) {
        advance(); // closing quote
      }
      break;
    }
  }

  /**
   * Scans the tokens inside a `{expr}` interpolation, up to and
   * including the matching closing brace. The closing brace becomes
   * an `InterpolationEnd` token, not an `RBrace` token.
   */
  function scanInterpolationBody(): void {
    let depth = 1;
    while (pos < length && depth > 0) {
      const char = current();
      if (char === " " || char === "\t" || char === "\n" || char === "\r") {
        advance();
        continue;
      }
      if (char === "#") {
        skipLineComment();
        continue;
      }
      if (char === "<" && peek(1) === "#") {
        skipBlockComment();
        continue;
      }
      if (char === "}") {
        depth -= 1;
        const endLine = line;
        const endColumn = column;
        advance();
        if (depth === 0) {
          tokens.push({
            kind: "InterpolationEnd",
            text: "}",
            line: endLine,
            column: endColumn,
          });
        } else {
          push("RBrace", "}", endLine, endColumn);
        }
        continue;
      }
      if (char === "{") {
        depth += 1;
        const startLine = line;
        const startColumn = column;
        advance();
        push("LBrace", "{", startLine, startColumn);
        continue;
      }
      scanOneToken();
    }
  }

  /** Scans an identifier or a keyword. */
  function scanIdentifier(): void {
    const startLine = line;
    const startColumn = column;
    const start = pos;
    while (isIdentifierPart(current())) {
      advance();
    }
    const text = source.slice(start, pos);
    push(KEYWORDS.has(text) ? "Keyword" : "Identifier", text, startLine, startColumn);
  }

  /** Scans an operator or a punctuation mark, using maximal munch. */
  function scanOperator(): void {
    const startLine = line;
    const startColumn = column;
    const twoChar = source.slice(pos, pos + 2);
    for (const [text, kind] of TWO_CHAR_OPERATORS) {
      if (twoChar === text) {
        advance();
        advance();
        push(kind, text, startLine, startColumn);
        return;
      }
    }
    const oneChar = current();
    if (oneChar !== undefined && oneChar in ONE_CHAR_OPERATORS) {
      const kind = ONE_CHAR_OPERATORS[oneChar] as TokenKind;
      advance();
      push(kind, oneChar, startLine, startColumn);
      return;
    }
    // An unrecognized character. Skip it so the lexer always makes
    // progress. This should not happen for well-formed Verse source.
    advance();
  }

  /** Scans exactly one non-trivia token at the current position. */
  function scanOneToken(): void {
    const char = current();
    if (isDigit(char)) {
      scanNumber();
    } else if (char === "'") {
      scanChar();
    } else if (char === '"') {
      scanString();
    } else if (isIdentifierStart(char)) {
      scanIdentifier();
    } else {
      scanOperator();
    }
  }

  for (;;) {
    if (pos >= length) {
      break;
    }
    const char = current();

    if (char === " " || char === "\t" || char === "\r") {
      advance();
      continue;
    }

    if (char === "\n") {
      advance();
      if (suppressDepth === 0) {
        atLineStart = true;
      }
      continue;
    }

    if (char === "#") {
      skipLineComment();
      continue;
    }

    if (char === "<" && peek(1) === "#") {
      skipBlockComment();
      continue;
    }

    // Reached real content. Compare indentation if this is the
    // start of a physical line while indentation tracking is active.
    if (suppressDepth === 0 && atLineStart) {
      atLineStart = false;
      if (char === "}") {
        // A "}" never opens or closes a synthetic block by its own
        // column. Closing the brace region flushes any open blocks;
        // see `push`. Skip the width comparison here.
      } else {
        const width = column - 1;
        const tokenLine = line;
        const tokenColumn = column;
        if (!baselineSet) {
          baselineSet = true;
          indentStack = [width];
        } else {
          const top = indentStack[indentStack.length - 1] ?? 0;
          if (width > top) {
            indentStack.push(width);
            tokens.push({
              kind: "BlockStart",
              text: "",
              line: tokenLine,
              column: tokenColumn,
            });
          } else if (width === top) {
            // A line that ends with "and" or "or" continues onto the
            // next line at the same column. Suppress the Newline so the
            // parser reads both lines as one expression.
            const last = tokens[tokens.length - 1];
            const continuesExpr =
              last !== undefined &&
              last.kind === "Keyword" &&
              (last.text === "and" || last.text === "or");
            if (!continuesExpr) {
              tokens.push({
                kind: "Newline",
                text: "",
                line: tokenLine,
                column: tokenColumn,
              });
            }
          } else {
            while (indentStack.length > 1 && (indentStack[indentStack.length - 1] ?? 0) > width) {
              indentStack.pop();
              tokens.push({
                kind: "BlockEnd",
                text: "",
                line: tokenLine,
                column: tokenColumn,
              });
            }
          }
        }
      }
    }

    scanOneToken();
  }

  while (indentStack.length > 1) {
    indentStack.pop();
    tokens.push({ kind: "BlockEnd", text: "", line, column });
  }
  tokens.push({ kind: "EOF", text: "", line, column });

  return tokens;
}
