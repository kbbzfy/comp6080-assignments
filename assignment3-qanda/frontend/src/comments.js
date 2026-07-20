/** Milestone 4: comment ordering and relative time. */
export function commentAgo(iso) {
  const ms = Date.now() - new Date(iso).getTime();
  const sec = Math.floor(ms / 1000);
  if (sec < 60) return 'Just now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} minute(s) ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} hour(s) ago`;
  const day = Math.floor(hr / 24);
  if (day <= 6) return `${day} day(s) ago`;
  const wk = Math.floor(day / 7);
  return `${wk} week(s) ago`;
}

export function commentsArrayFromPayload(data) {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.comments)) return data.comments;
  return [];
}

export function parentIdOf(c) {
  const v = c.parentCommentId != null ? c.parentCommentId : (c.parentId != null ? c.parentId : c.parent);
  if (v === undefined || v === null || v === '') return null;
  return v;
}

export function ts(c) {
  return new Date(c.createdAt || c.created || 0).getTime();
}

/** Roots newest-first; each subtree children oldest-first (DFS). */
export function orderedCommentRows(comments) {
  if (!comments.length) return [];
  const byParent = new Map();
  comments.forEach((c) => {
    const p = parentIdOf(c);
    const key = p == null ? '__root__' : String(p);
    if (!byParent.has(key)) byParent.set(key, []);
    byParent.get(key).push(c);
  });
  const roots = byParent.get('__root__') || [];
  roots.sort((a, b) => ts(b) - ts(a));
  byParent.forEach((arr, k) => {
    if (k === '__root__') return;
    arr.sort((a, b) => ts(a) - ts(b));
  });
  const out = [];
  const visit = (c, depth) => {
    out.push({ comment: c, depth });
    const kids = byParent.get(String(c.id)) || [];
    kids.forEach((k) => visit(k, depth + 1));
  };
  roots.forEach((r) => visit(r, 0));
  return out;
}
