(function (AG) {
  'use strict';

  const { stripHtmlKeepMath } = AG;

  const FIELD_SEPARATOR = '\x1f';

  let sqlPromise = null;

  function getSqlEngine() {
    if (!sqlPromise) {
      sqlPromise = initSqlJs();
    }
    return sqlPromise;
  }

  function isZstdBytes(u8) {
    return (
      u8 && u8.length >= 4 && u8[0] === 0x28 && u8[1] === 0xb5 && u8[2] === 0x2f && u8[3] === 0xfd
    );
  }

  function maybeDecompress(u8) {
    if (!u8 || !u8.length) return new Uint8Array(0);
    const arr = u8 instanceof Uint8Array ? u8 : new Uint8Array(u8);
    if (isZstdBytes(arr)) {
      try {
        return fzstd.decompress(arr);
      } catch {
        return arr;
      }
    }
    return arr;
  }

  function readVarint(buf, offset) {
    let result = 0n;
    let shift = 0n;
    let pos = offset;
    while (pos < buf.length) {
      const b = BigInt(buf[pos++]);
      result |= (b & 0x7fn) << shift;
      if ((b & 0x80n) === 0n) return { value: Number(result), nextOffset: pos };
      shift += 7n;
      if (shift > 63n) break;
    }
    return null;
  }

  function parseProtobufFields(buf) {
    const fields = {};
    if (!buf || !buf.length) return fields;
    let pos = 0;
    while (pos < buf.length) {
      const tag = readVarint(buf, pos);
      if (!tag || tag.value === 0) break;
      pos = tag.nextOffset;
      const fieldNum = tag.value >>> 3;
      const wireType = tag.value & 0x07;
      if (wireType === 0) {
        const v = readVarint(buf, pos);
        if (!v) break;
        pos = v.nextOffset;
        (fields[fieldNum] ||= []).push(v.value);
      } else if (wireType === 1) {
        pos += 8;
      } else if (wireType === 2) {
        const lenInfo = readVarint(buf, pos);
        if (!lenInfo || lenInfo.value < 0 || lenInfo.nextOffset + lenInfo.value > buf.length) break;
        const slice = buf.subarray(lenInfo.nextOffset, lenInfo.nextOffset + lenInfo.value);
        pos = lenInfo.nextOffset + lenInfo.value;
        (fields[fieldNum] ||= []).push(slice);
      } else if (wireType === 5) {
        pos += 4;
      } else {
        break;
      }
    }
    return fields;
  }

  function uint8ToBase64(u8) {
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < u8.length; i += chunk) {
      binary += String.fromCharCode.apply(null, u8.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function guessMime(name = '') {
    const lower = name.toLowerCase();
    if (lower.endsWith('.png')) return 'image/png';
    if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
    if (lower.endsWith('.gif')) return 'image/gif';
    if (lower.endsWith('.webp')) return 'image/webp';
    if (lower.endsWith('.svg')) return 'image/svg+xml';
    return 'application/octet-stream';
  }

  function stripHtml(html = '') {
    const withoutSound = String(html || '').replace(/\[sound:[^\]]+\]/gi, ' ');
    return stripHtmlKeepMath(withoutSound);
  }

  function preserveStructuredHtmlIfPresent(rawHtml = '', plainFallback = '') {
    const s = String(rawHtml || '')
      .replace(/\[sound:[^\]]+\]/gi, '')
      .trim();
    if (/<(table|ul|ol|pre|code|details|blockquote)\b/i.test(s)) {
      return s;
    }
    return plainFallback;
  }

  function queryObjects(db, sql) {
    try {
      const res = db.exec(sql);
      if (!res || !res[0]) return [];
      const { columns, values } = res[0];
      return values.map((row) => {
        const obj = {};
        columns.forEach((col, i) => {
          obj[col] = row[i];
        });
        return obj;
      });
    } catch {
      return [];
    }
  }

  Object.assign(AG, {
    FIELD_SEPARATOR,
    getSqlEngine,
    guessMime,
    maybeDecompress,
    parseProtobufFields,
    preserveStructuredHtmlIfPresent,
    queryObjects,
    stripHtml,
    uint8ToBase64,
  });
})((window.AG = window.AG || {}));
