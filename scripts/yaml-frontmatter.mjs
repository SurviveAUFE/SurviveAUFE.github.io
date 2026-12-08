function stripYamlComment(line) {
  let quote = null;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quote) {
      if (quote === '"' && ch === '\\') {
        i += 1;
        continue;
      }
      if (quote === "'" && ch === "'" && line[i + 1] === "'") {
        i += 1;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '#' && (i === 0 || /\s/.test(line[i - 1]))) {
      return line.slice(0, i);
    }
  }
  return line;
}

function unescapeDoubleQuoted(raw, lineNo = 1) {
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (ch !== '\\') {
      out += ch;
      continue;
    }
    if (i + 1 >= raw.length) {
      throw new Error(`Unsupported YAML escape sequence at line ${lineNo}`);
    }
    const next = raw[i + 1];
    if (next === '\r' && raw[i + 2] === '\n') {
      i += 2;
      while (i + 1 < raw.length && (raw[i + 1] === ' ' || raw[i + 1] === '\t')) i += 1;
      continue;
    }
    if (next === '\n') {
      i += 1;
      while (i + 1 < raw.length && (raw[i + 1] === ' ' || raw[i + 1] === '\t')) i += 1;
      continue;
    }
    switch (next) {
      case '0': out += '\0'; i += 1; break;
      case 'a': out += '\u0007'; i += 1; break;
      case 'b': out += '\b'; i += 1; break;
      case 't':
      case '\t': out += '\t'; i += 1; break;
      case 'n': out += '\n'; i += 1; break;
      case 'v': out += '\v'; i += 1; break;
      case 'f': out += '\f'; i += 1; break;
      case 'r': out += '\r'; i += 1; break;
      case 'e': out += '\u001b'; i += 1; break;
      case ' ': out += ' '; i += 1; break;
      case '"': out += '"'; i += 1; break;
      case '/': out += '/'; i += 1; break;
      case '\\': out += '\\'; i += 1; break;
      case 'N': out += '\u0085'; i += 1; break;
      case '_': out += '\u00a0'; i += 1; break;
      case 'L': out += '\u2028'; i += 1; break;
      case 'P': out += '\u2029'; i += 1; break;
      case 'x': {
        const hex = raw.slice(i + 2, i + 4);
        if (!/^[0-9a-fA-F]{2}$/.test(hex)) {
          throw new Error(`Invalid YAML hex escape at line ${lineNo}`);
        }
        out += String.fromCodePoint(Number.parseInt(hex, 16));
        i += 3;
        break;
      }
      case 'u': {
        const hex = raw.slice(i + 2, i + 6);
        if (!/^[0-9a-fA-F]{4}$/.test(hex)) {
          throw new Error(`Invalid YAML Unicode escape at line ${lineNo}`);
        }
        out += String.fromCodePoint(Number.parseInt(hex, 16));
        i += 5;
        break;
      }
      case 'U': {
        const hex = raw.slice(i + 2, i + 10);
        if (!/^[0-9a-fA-F]{8}$/.test(hex)) {
          throw new Error(`Invalid YAML 8-digit Unicode escape at line ${lineNo}`);
        }
        const cp = Number.parseInt(hex, 16);
        if (cp > 0x10ffff) {
          throw new Error(`Out-of-range YAML Unicode escape at line ${lineNo}`);
        }
        out += String.fromCodePoint(cp);
        i += 9;
        break;
      }
      default:
        throw new Error(`Unsupported YAML escape sequence at line ${lineNo}`);
    }
  }
  return out;
}

function parseScalar(raw, lineNo = 1) {
  const s = raw.trim();
  if (!s) return '';
  if (s.startsWith('"') && s.endsWith('"') && s.length >= 2) {
    return unescapeDoubleQuoted(s.slice(1, -1), lineNo);
  }
  if (s.startsWith("'") && s.endsWith("'") && s.length >= 2) {
    return s.slice(1, -1).replace(/''/g, "'");
  }
  if (s === 'null' || s === '~') return null;
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(s)) return Number(s);
  return s;
}

function extractLeadingProperty(raw, lineNo) {
  let rest = raw.trim();
  let anchor = null;
  while (rest.startsWith('&') || rest.startsWith('!')) {
    if (rest.startsWith('!')) {
      throw new Error(`Unsupported YAML tag at line ${lineNo}`);
    }
    const m = rest.match(/^&([^\s,\]\}]+)(?:\s+([\s\S]*))?$/);
    if (!m) {
      throw new Error(`Invalid YAML anchor syntax at line ${lineNo}`);
    }
    anchor = m[1];
    rest = (m[2] ?? '').trim();
  }
  return { anchor, rest };
}

function resolveAlias(raw, anchors, lineNo) {
  const m = raw.trim().match(/^\*([^\s,\]\}]+)$/);
  if (!m) return null;
  const name = m[1];
  if (!anchors.has(name)) {
    throw new Error(`Unknown YAML alias at line ${lineNo}`);
  }
  return anchors.get(name);
}

function splitMappingLine(text) {
  let quote = null;
  let flowDepth = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quote) {
      if (quote === '"' && ch === '\\') {
        i += 1;
        continue;
      }
      if (quote === "'" && ch === "'" && text[i + 1] === "'") {
        i += 1;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '[' || ch === '{') {
      flowDepth += 1;
      continue;
    }
    if (ch === ']' || ch === '}') {
      flowDepth = Math.max(0, flowDepth - 1);
      continue;
    }
    if (flowDepth === 0 && ch === ':' && (i + 1 === text.length || /\s/.test(text[i + 1]))) {
      const keyRaw = text.slice(0, i).trim();
      if (!keyRaw) return null;
      const valRaw = text.slice(i + 1).trim();
      return { key: String(parseScalar(keyRaw) ?? keyRaw), valRaw };
    }
  }
  return null;
}

function isFlowBalanced(src) {
  let depth = 0;
  let quote = null;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quote) {
      if (quote === '"' && ch === '\\') {
        i += 1;
        continue;
      }
      if (quote === "'" && ch === "'" && src[i + 1] === "'") {
        i += 1;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '[' || ch === '{') depth += 1;
    else if (ch === ']' || ch === '}') {
      depth -= 1;
      if (depth < 0) return false;
    }
  }
  return depth === 0 && quote === null;
}

function isQuotedComplete(src) {
  const q = src[0];
  if (q !== '"' && q !== "'") return true;
  for (let i = 1; i < src.length; i += 1) {
    const ch = src[i];
    if (q === '"' && ch === '\\') {
      i += 1;
      continue;
    }
    if (q === "'" && ch === "'" && src[i + 1] === "'") {
      i += 1;
      continue;
    }
    if (ch === q) {
      return src.slice(i + 1).trim() === '';
    }
  }
  return false;
}

function collectFlowBlock(lines, startIdx, initialText, baseLineNo, anchors) {
  let combined = initialText;
  let idx = startIdx;

  while (!isFlowBalanced(combined) && idx + 1 < lines.length) {
    idx += 1;
    combined += `\n${lines[idx].text}`;
  }
  if (!isFlowBalanced(combined)) {
    throw new Error(`Unterminated YAML flow structure starting at line ${baseLineNo}`);
  }

  return { value: parseFlowValue(combined, baseLineNo, anchors), nextIdx: idx + 1 };
}

function parseFlowValue(src, lineNo, anchors) {
  let pos = 0;

  function skipWs() {
    while (pos < src.length) {
      const ch = src[pos];
      if (/\s/.test(ch)) {
        pos += 1;
        continue;
      }
      if (ch === '#') {
        while (pos < src.length && src[pos] !== '\n') pos += 1;
        continue;
      }
      break;
    }
  }

  function parseString() {
    const q = src[pos];
    pos += 1;
    const start = pos;
    while (pos < src.length) {
      const ch = src[pos];
      if (q === '"' && ch === '\\') {
        if (pos + 1 >= src.length) {
          throw new Error(`Unterminated escape in YAML flow string at line ${lineNo}`);
        }
        pos += 2;
        continue;
      }
      if (q === "'" && ch === "'" && src[pos + 1] === "'") {
        pos += 2;
        continue;
      }
      if (ch === q) {
        const rawInner = src.slice(start, pos);
        pos += 1;
        const value = q === '"'
          ? unescapeDoubleQuoted(rawInner, lineNo)
          : rawInner.replace(/''/g, "'");
        return { value, line: lineNo };
      }
      pos += 1;
    }
    throw new Error(`Unterminated string in YAML flow value at line ${lineNo}`);
  }

  function parseSeq() {
    pos += 1; // [
    const items = [];
    skipWs();
    while (pos < src.length && src[pos] !== ']') {
      const before = pos;
      items.push(parseAny());
      skipWs();
      if (src[pos] === ',') {
        pos += 1;
        skipWs();
      } else {
        break;
      }
      if (pos === before) break;
    }
    if (src[pos] !== ']') {
      throw new Error(`Expected ']' in YAML flow sequence at line ${lineNo}`);
    }
    pos += 1;
    return { value: items, line: lineNo };
  }

  function parseMap() {
    pos += 1; // {
    const entries = [];
    skipWs();
    while (pos < src.length && src[pos] !== '}') {
      const before = pos;
      const keyNode = parseAny(true);
      skipWs();
      if (src[pos] === ':') pos += 1;
      skipWs();
      const valNode = (src[pos] === ',' || src[pos] === '}')
        ? { value: null, line: lineNo }
        : parseAny();
      const keyStr = String(keyNode.value ?? '');
      if (keyStr === '<<') {
        mergeNodeIntoEntries(valNode, entries);
      } else {
        entries.push([keyStr, valNode]);
      }
      skipWs();
      if (src[pos] === ',') {
        pos += 1;
        skipWs();
      } else {
        break;
      }
      if (pos === before) break;
    }
    if (src[pos] !== '}') {
      throw new Error(`Expected '}' in YAML flow mapping at line ${lineNo}`);
    }
    pos += 1;
    return { value: Object.fromEntries(entries), line: lineNo, entries };
  }

  function parsePlain(stopAtColon = false) {
    const start = pos;
    while (pos < src.length) {
      const ch = src[pos];
      if (ch === ',' || ch === ']' || ch === '}') break;
      if (stopAtColon && ch === ':' && (pos + 1 >= src.length || /\s/.test(src[pos + 1]))) break;
      pos += 1;
    }
    const raw = src.slice(start, pos).trim();
    const aliased = resolveAlias(raw, anchors, lineNo);
    if (aliased) return aliased;
    return { value: parseScalar(raw, lineNo), line: lineNo };
  }

  function parseAny(stopAtColon = false) {
    skipWs();
    let anchor = null;
    while (src[pos] === '&' || src[pos] === '!') {
      if (src[pos] === '!') {
        throw new Error(`Unsupported YAML tag in flow value at line ${lineNo}`);
      }
      pos += 1;
      const start = pos;
      while (pos < src.length && !/[\s,\]\}:]/.test(src[pos])) pos += 1;
      anchor = src.slice(start, pos);
      skipWs();
    }

    const ch = src[pos];
    let node;
    if (ch === '[') node = parseSeq();
    else if (ch === '{') node = parseMap();
    else if (ch === '"' || ch === "'") node = parseString();
    else if (ch === '*') {
      const start = pos;
      while (pos < src.length && !/[\s,\]\}:]/.test(src[pos])) pos += 1;
      node = resolveAlias(src.slice(start, pos), anchors, lineNo);
    } else {
      node = parsePlain(stopAtColon);
    }
    if (anchor) anchors.set(anchor, node);
    return node;
  }

  const result = parseAny();
  skipWs();
  if (pos < src.length) {
    throw new Error(`Unexpected trailing content in YAML flow value at line ${lineNo}`);
  }
  return result;
}

function mergeNodeIntoEntries(valNode, entries) {
  if (!valNode || typeof valNode !== 'object') return;
  if (Array.isArray(valNode.value)) {
    for (const item of valNode.value) mergeNodeIntoEntries(item, entries);
    return;
  }
  if (valNode.value && typeof valNode.value === 'object') {
    const srcEntries = valNode.entries || Object.entries(valNode.value);
    for (const [k, v] of srcEntries) {
      if (!entries.some(([ek]) => ek === k)) {
        entries.push([k, v]);
      }
    }
  }
}

function skipBlank(lines, idx) {
  let i = idx;
  while (i < lines.length && lines[i].text.trim() === '') i += 1;
  return i;
}

function parseBlockScalar(lines, startIdx, parentIndent, style) {
  let idx = startIdx;
  const rawChunks = [];
  let blockIndent = -1;
  while (idx < lines.length) {
    const line = lines[idx];
    if (line.rawNoComment.trim() === '') {
      rawChunks.push('');
      idx += 1;
      continue;
    }
    if (line.indent <= parentIndent) break;
    if (blockIndent === -1) blockIndent = line.indent;
    rawChunks.push(line.rawNoComment.slice(Math.min(blockIndent, line.rawNoComment.length)));
    idx += 1;
  }
  const joined = style.startsWith('>')
    ? rawChunks.map((s) => s.trim()).join(' ').trim()
    : rawChunks.join('\n');
  return { value: joined, nextIdx: idx };
}

function collectMultilinePlainOrQuoted(lines, startIdx, initialText, minContIndent, lineNo) {
  let idx = startIdx + 1;
  if (initialText.startsWith('"') || initialText.startsWith("'")) {
    let combined = initialText;
    while (!isQuotedComplete(combined) && idx < lines.length) {
      combined += `\n${lines[idx].text}`;
      idx += 1;
    }
    if (!isQuotedComplete(combined)) {
      throw new Error(`Unterminated quoted YAML scalar at line ${lineNo}`);
    }
    return { value: parseScalar(combined, lineNo), nextIdx: idx };
  }

  const parts = [initialText.trim()];
  while (idx < lines.length) {
    const cur = lines[idx];
    if (cur.text === '') {
      const nextNonBlank = skipBlank(lines, idx + 1);
      if (nextNonBlank >= lines.length || lines[nextNonBlank].indent < minContIndent) break;
      parts.push('');
      idx += 1;
      continue;
    }
    if (cur.indent < minContIndent) break;
    parts.push(cur.text);
    idx += 1;
  }
  return { value: parseScalar(parts.join(' ').replace(/\s+/g, ' ').trim(), lineNo), nextIdx: idx };
}

function isSeqItem(text) {
  return text === '-' || text.startsWith('- ');
}

function parseScalarOrInlineValue(lines, idx, rawVal, minContIndent, lineNo, anchors) {
  const { anchor, rest } = extractLeadingProperty(rawVal, lineNo);
  let node;
  let nextIdx;

  if (!rest) {
    node = { value: null, line: lineNo };
    nextIdx = idx + 1;
  } else if (rest.startsWith('[') || rest.startsWith('{')) {
    const res = collectFlowBlock(lines, idx, rest, lineNo, anchors);
    node = res.value;
    nextIdx = res.nextIdx;
  } else if (/^[|>][+-]?$/.test(rest)) {
    const res = parseBlockScalar(lines, idx + 1, minContIndent - 1, rest);
    node = { value: res.value, line: lineNo };
    nextIdx = res.nextIdx;
  } else if (rest.startsWith('*')) {
    node = resolveAlias(rest, anchors, lineNo);
    nextIdx = idx + 1;
  } else {
    const res = collectMultilinePlainOrQuoted(lines, idx, rest, minContIndent, lineNo);
    node = { value: res.value, line: lineNo };
    nextIdx = res.nextIdx;
  }

  if (anchor) anchors.set(anchor, node);
  return { node, nextIdx };
}

function parseBlock(lines, startIdx, minIndent, anchors) {
  const idx0 = skipBlank(lines, startIdx);
  if (idx0 >= lines.length) return { node: { value: null, line: 1 }, nextIdx: idx0 };

  const first = lines[idx0];
  if (first.indent < minIndent) return { node: { value: null, line: first.lineNo }, nextIdx: idx0 };

  if (first.text.startsWith('&') || first.text.startsWith('!')) {
    const { anchor, rest } = extractLeadingProperty(first.text, first.lineNo);
    if (!rest) {
      const nextIdx = skipBlank(lines, idx0 + 1);
      if (nextIdx < lines.length && lines[nextIdx].indent >= first.indent) {
        const sub = parseBlock(lines, nextIdx, first.indent, anchors);
        if (anchor) anchors.set(anchor, sub.node);
        return sub;
      }
      const emptyNode = { value: null, line: first.lineNo };
      if (anchor) anchors.set(anchor, emptyNode);
      return { node: emptyNode, nextIdx: idx0 + 1 };
    }
    const virtualLines = [
      {
        lineNo: first.lineNo,
        indent: first.indent,
        text: rest,
        rawNoComment: `${' '.repeat(first.indent)}${rest}`,
      },
      ...lines.slice(idx0 + 1),
    ];
    const sub = parseBlock(virtualLines, 0, first.indent, anchors);
    if (anchor) anchors.set(anchor, sub.node);
    return { node: sub.node, nextIdx: idx0 + sub.nextIdx };
  }

  if (first.text.startsWith('[') || first.text.startsWith('{')) {
    const res = collectFlowBlock(lines, idx0, first.text, first.lineNo, anchors);
    return { node: res.value, nextIdx: res.nextIdx };
  }

  if (isSeqItem(first.text)) {
    return parseSequence(lines, idx0, first.indent, anchors);
  }

  if (splitMappingLine(first.text)) {
    return parseMapping(lines, idx0, first.indent, anchors);
  }

  return parseScalarOrInlineValue(lines, idx0, first.text, first.indent + 1, first.lineNo, anchors);
}

function parseSequence(lines, startIdx, seqIndent, anchors) {
  const items = [];
  let idx = startIdx;
  const startLine = lines[startIdx].lineNo;

  while (idx < lines.length) {
    idx = skipBlank(lines, idx);
    if (idx >= lines.length) break;
    const cur = lines[idx];
    if (cur.indent !== seqIndent || !isSeqItem(cur.text)) break;

    if (cur.text === '-') {
      const nextIdx = skipBlank(lines, idx + 1);
      if (nextIdx < lines.length && lines[nextIdx].indent > seqIndent) {
        const sub = parseBlock(lines, nextIdx, seqIndent + 1, anchors);
        items.push(sub.node);
        idx = sub.nextIdx;
      } else {
        items.push({ value: null, line: cur.lineNo });
        idx += 1;
      }
      continue;
    }

    const rawAfterDash = cur.rawNoComment.slice(seqIndent + 2);
    const leadingSpaces = rawAfterDash.length - rawAfterDash.trimStart().length;
    const itemIndent = seqIndent + 2 + leadingSpaces;
    const trimmedRest = rawAfterDash.trimStart();

    const { anchor, rest } = extractLeadingProperty(trimmedRest, cur.lineNo);
    if (!rest) {
      const nextIdx = skipBlank(lines, idx + 1);
      if (nextIdx < lines.length && lines[nextIdx].indent > seqIndent) {
        const sub = parseBlock(lines, nextIdx, seqIndent + 1, anchors);
        if (anchor) anchors.set(anchor, sub.node);
        items.push(sub.node);
        idx = sub.nextIdx;
      } else {
        const emptyNode = { value: null, line: cur.lineNo };
        if (anchor) anchors.set(anchor, emptyNode);
        items.push(emptyNode);
        idx += 1;
      }
      continue;
    }

    if (rest.startsWith('[') || rest.startsWith('{')) {
      const res = collectFlowBlock(lines, idx, rest, cur.lineNo, anchors);
      if (anchor) anchors.set(anchor, res.value);
      items.push(res.value);
      idx = res.nextIdx;
      continue;
    }

    if (isSeqItem(rest) || splitMappingLine(rest)) {
      const virtualLines = [
        {
          lineNo: cur.lineNo,
          indent: itemIndent,
          text: rest,
          rawNoComment: `${' '.repeat(itemIndent)}${rest}`,
        },
        ...lines.slice(idx + 1),
      ];
      const sub = parseBlock(virtualLines, 0, itemIndent, anchors);
      if (anchor) anchors.set(anchor, sub.node);
      items.push(sub.node);
      idx = idx + sub.nextIdx;
      continue;
    }

    const res = parseScalarOrInlineValue(lines, idx, trimmedRest, seqIndent + 1, cur.lineNo, anchors);
    items.push(res.node);
    idx = res.nextIdx;
  }

  return { node: { value: items, line: startLine }, nextIdx: idx };
}

function parseMapping(lines, startIdx, mapIndent, anchors) {
  const entries = [];
  let idx = startIdx;
  const startLine = lines[startIdx].lineNo;

  while (idx < lines.length) {
    idx = skipBlank(lines, idx);
    if (idx >= lines.length) break;
    const cur = lines[idx];
    if (cur.indent !== mapIndent || isSeqItem(cur.text)) break;

    const kv = splitMappingLine(cur.text);
    if (!kv) break;

    const { key, valRaw } = kv;
    let valNode;

    if (!valRaw) {
      const nextIdx = skipBlank(lines, idx + 1);
      if (nextIdx < lines.length) {
        const nextLine = lines[nextIdx];
        if (nextLine.indent >= mapIndent && isSeqItem(nextLine.text)) {
          const sub = parseBlock(lines, nextIdx, mapIndent, anchors);
          valNode = sub.node;
          idx = sub.nextIdx;
        } else if (nextLine.indent > mapIndent) {
          const sub = parseBlock(lines, nextIdx, mapIndent + 1, anchors);
          valNode = sub.node;
          idx = sub.nextIdx;
        } else {
          valNode = { value: null, line: cur.lineNo };
          idx += 1;
        }
      } else {
        valNode = { value: null, line: cur.lineNo };
        idx += 1;
      }
    } else {
      const { anchor, rest } = extractLeadingProperty(valRaw, cur.lineNo);
      if (!rest) {
        const nextIdx = skipBlank(lines, idx + 1);
        if (nextIdx < lines.length && (lines[nextIdx].indent > mapIndent || (lines[nextIdx].indent >= mapIndent && isSeqItem(lines[nextIdx].text)))) {
          const sub = parseBlock(lines, nextIdx, mapIndent, anchors);
          valNode = sub.node;
          idx = sub.nextIdx;
        } else {
          valNode = { value: null, line: cur.lineNo };
          idx += 1;
        }
        if (anchor) anchors.set(anchor, valNode);
      } else {
        const res = parseScalarOrInlineValue(lines, idx, valRaw, mapIndent + 1, cur.lineNo, anchors);
        valNode = res.node;
        idx = res.nextIdx;
      }
    }

    if (key === '<<') {
      mergeNodeIntoEntries(valNode, entries);
    } else {
      entries.push([key, valNode]);
    }
  }

  return { node: { value: Object.fromEntries(entries), entries, line: startLine }, nextIdx: idx };
}

export function parseYamlFrontmatter(yamlText, baseLineNo = 2) {
  const rawLines = yamlText.split(/\r?\n/);
  const lines = rawLines.map((raw, i) => {
    const noComment = stripYamlComment(raw);
    const trimmedEnd = noComment.replace(/\s+$/, '');
    const indent = trimmedEnd.length - trimmedEnd.trimStart().length;
    return {
      lineNo: baseLineNo + i,
      indent,
      text: trimmedEnd.trim(),
      rawNoComment: trimmedEnd,
    };
  });

  const anchors = new Map();
  const { node, nextIdx } = parseBlock(lines, 0, 0, anchors);
  const trailingIdx = skipBlank(lines, nextIdx);
  if (trailingIdx < lines.length) {
    throw new Error(`Unsupported or unconsumed YAML at line ${lines[trailingIdx].lineNo}`);
  }
  return node;
}
