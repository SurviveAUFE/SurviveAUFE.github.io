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

function unescapeDoubleQuoted(raw) {
  return raw.replace(/\\(["\\/bfnrt0]|x[0-9a-fA-F]{2}|u[0-9a-fA-F]{4})/g, (_, esc) => {
    switch (esc[0]) {
      case '"': return '"';
      case '\\': return '\\';
      case '/': return '/';
      case 'b': return '\b';
      case 'f': return '\f';
      case 'n': return '\n';
      case 'r': return '\r';
      case 't': return '\t';
      case '0': return '\0';
      case 'x':
      case 'u':
        return String.fromCharCode(Number.parseInt(esc.slice(1), 16));
      default:
        return esc;
    }
  });
}

function parseScalar(raw) {
  const s = raw.trim();
  if (!s) return '';
  if (s.startsWith('"') && s.endsWith('"') && s.length >= 2) {
    return unescapeDoubleQuoted(s.slice(1, -1));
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

function collectFlowBlock(lines, startIdx, initialText, baseLineNo) {
  let combined = initialText;
  let idx = startIdx;

  const isBalanced = (src) => {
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
        if (depth <= 0) return true;
      }
    }
    return depth <= 0;
  };

  while (!isBalanced(combined) && idx + 1 < lines.length) {
    idx += 1;
    combined += `\n${lines[idx].text}`;
  }

  return { value: parseFlowValue(combined, baseLineNo), nextIdx: idx + 1 };
}

function parseFlowValue(src, lineNo) {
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
    let out = '';
    while (pos < src.length) {
      const ch = src[pos];
      if (q === '"' && ch === '\\') {
        const next = src[pos + 1] ?? '';
        if (next === 'x' && /^[0-9a-fA-F]{2}$/.test(src.slice(pos + 2, pos + 4))) {
          out += String.fromCharCode(Number.parseInt(src.slice(pos + 2, pos + 4), 16));
          pos += 4;
          continue;
        }
        if (next === 'u' && /^[0-9a-fA-F]{4}$/.test(src.slice(pos + 2, pos + 6))) {
          out += String.fromCharCode(Number.parseInt(src.slice(pos + 2, pos + 6), 16));
          pos += 6;
          continue;
        }
        out += unescapeDoubleQuoted(`\\${next}`);
        pos += 2;
        continue;
      }
      if (q === "'" && ch === "'" && src[pos + 1] === "'") {
        out += "'";
        pos += 2;
        continue;
      }
      if (ch === q) {
        pos += 1;
        return { value: out, line: lineNo };
      }
      out += ch;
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
    if (src[pos] === ']') pos += 1;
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
      entries.push([String(keyNode.value ?? ''), valNode]);
      skipWs();
      if (src[pos] === ',') {
        pos += 1;
        skipWs();
      } else {
        break;
      }
      if (pos === before) break;
    }
    if (src[pos] === '}') pos += 1;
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
    return { value: parseScalar(src.slice(start, pos)), line: lineNo };
  }

  function parseAny(stopAtColon = false) {
    skipWs();
    const ch = src[pos];
    if (ch === '[') return parseSeq();
    if (ch === '{') return parseMap();
    if (ch === '"' || ch === "'") return parseString();
    return parsePlain(stopAtColon);
  }

  return parseAny();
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

function isSeqItem(text) {
  return text === '-' || text.startsWith('- ');
}

function parseBlock(lines, startIdx, minIndent) {
  const idx0 = skipBlank(lines, startIdx);
  if (idx0 >= lines.length) return { node: { value: null, line: 1 }, nextIdx: idx0 };

  const first = lines[idx0];
  if (first.indent < minIndent) return { node: { value: null, line: first.lineNo }, nextIdx: idx0 };

  if (first.text.startsWith('[') || first.text.startsWith('{')) {
    const res = collectFlowBlock(lines, idx0, first.text, first.lineNo);
    return { node: res.value, nextIdx: res.nextIdx };
  }

  if (isSeqItem(first.text)) {
    return parseSequence(lines, idx0, first.indent);
  }

  if (splitMappingLine(first.text)) {
    return parseMapping(lines, idx0, first.indent);
  }

  return { node: { value: parseScalar(first.text), line: first.lineNo }, nextIdx: idx0 + 1 };
}

function parseSequence(lines, startIdx, seqIndent) {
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
        const sub = parseBlock(lines, nextIdx, seqIndent + 1);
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

    if (trimmedRest.startsWith('[') || trimmedRest.startsWith('{')) {
      const res = collectFlowBlock(lines, idx, trimmedRest, cur.lineNo);
      items.push(res.value);
      idx = res.nextIdx;
      continue;
    }

    if (isSeqItem(trimmedRest) || splitMappingLine(trimmedRest)) {
      const virtualLines = [
        {
          lineNo: cur.lineNo,
          indent: itemIndent,
          text: trimmedRest,
          rawNoComment: `${' '.repeat(itemIndent)}${trimmedRest}`,
        },
        ...lines.slice(idx + 1),
      ];
      const sub = parseBlock(virtualLines, 0, itemIndent);
      items.push(sub.node);
      idx = idx + sub.nextIdx;
      continue;
    }

    if (/^[|>][+-]?$/.test(trimmedRest)) {
      const res = parseBlockScalar(lines, idx + 1, seqIndent, trimmedRest);
      items.push({ value: res.value, line: cur.lineNo });
      idx = res.nextIdx;
      continue;
    }

    items.push({ value: parseScalar(trimmedRest), line: cur.lineNo });
    idx += 1;
  }

  return { node: { value: items, line: startLine }, nextIdx: idx };
}

function parseMapping(lines, startIdx, mapIndent) {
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
    if (!valRaw) {
      const nextIdx = skipBlank(lines, idx + 1);
      if (nextIdx < lines.length) {
        const nextLine = lines[nextIdx];
        if (nextLine.indent >= mapIndent && isSeqItem(nextLine.text)) {
          const sub = parseBlock(lines, nextIdx, mapIndent);
          entries.push([key, sub.node]);
          idx = sub.nextIdx;
          continue;
        }
        if (nextLine.indent > mapIndent) {
          const sub = parseBlock(lines, nextIdx, mapIndent + 1);
          entries.push([key, sub.node]);
          idx = sub.nextIdx;
          continue;
        }
      }
      entries.push([key, { value: null, line: cur.lineNo }]);
      idx += 1;
      continue;
    }

    if (valRaw.startsWith('[') || valRaw.startsWith('{')) {
      const res = collectFlowBlock(lines, idx, valRaw, cur.lineNo);
      entries.push([key, res.value]);
      idx = res.nextIdx;
      continue;
    }

    if (/^[|>][+-]?$/.test(valRaw)) {
      const res = parseBlockScalar(lines, idx + 1, mapIndent, valRaw);
      entries.push([key, { value: res.value, line: cur.lineNo }]);
      idx = res.nextIdx;
      continue;
    }

    entries.push([key, { value: parseScalar(valRaw), line: cur.lineNo }]);
    idx += 1;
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

  const { node } = parseBlock(lines, 0, 0);
  return node;
}
