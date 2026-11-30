import http from 'node:http';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';
import { db, initSchema } from './db.js';
import { seedDatabaseIfEmpty, verifyPassword } from './seed.js';
import {
  authenticateRequest,
  createSession,
  requireAuth,
  requireRole,
  sanitizeUser
} from './auth.js';

initSchema();
seedDatabaseIfEmpty();

const app = express();
const server = http.createServer(app);

const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173';

app.use(
  cors({
    origin: CORS_ORIGIN,
    credentials: true
  })
);
app.use(express.json({ limit: '15mb' }));
app.use(authenticateRequest);

const io = new SocketIOServer(server, {
  cors: {
    origin: CORS_ORIGIN,
    methods: ['GET', 'POST', 'PATCH', 'DELETE']
  }
});

// Map<documentId, Map<socketId, participant>>
const roomPresence = new Map();

function getRoomParticipants(documentId) {
  const docMap = roomPresence.get(String(documentId));
  return docMap ? Array.from(docMap.values()) : [];
}

function broadcastPresence(documentId) {
  const participants = getRoomParticipants(documentId);
  io.to(`doc:${documentId}`).emit('circle:presence', {
    documentId: Number(documentId),
    participants
  });
}

io.on('connection', (socket) => {
  socket.on('circle:join', ({ documentId, user, currentPage = 1, isLeader = false }) => {
    if (!documentId || !user) return;
    const key = String(documentId);
    socket.join(`doc:${key}`);
    socket.data.documentId = key;

    if (!roomPresence.has(key)) {
      roomPresence.set(key, new Map());
    }
    const docMap = roomPresence.get(key);

    // If joining as leader, demote any previous leader in this room
    if (isLeader) {
      for (const p of docMap.values()) {
        p.isLeader = false;
      }
    }

    docMap.set(socket.id, {
      socketId: socket.id,
      userId: user.id,
      displayName: user.display_name,
      role: user.role,
      avatarColor: user.avatar_color,
      currentPage: Number(currentPage) || 1,
      isLeader: Boolean(isLeader),
      focusPassageId: null
    });

    broadcastPresence(key);
  });

  socket.on('circle:leave', ({ documentId }) => {
    const key = String(documentId || socket.data.documentId || '');
    if (!key) return;
    socket.leave(`doc:${key}`);
    const docMap = roomPresence.get(key);
    if (docMap) {
      docMap.delete(socket.id);
      if (docMap.size === 0) roomPresence.delete(key);
    }
    broadcastPresence(key);
  });

  socket.on('circle:sync-state', ({ documentId, activePage, scrollRatio = 0, isLeader }) => {
    const key = String(documentId || socket.data.documentId || '');
    if (!key) return;
    const docMap = roomPresence.get(key);
    const participant = docMap?.get(socket.id);

    if (participant) {
      if (activePage !== undefined) participant.currentPage = Number(activePage) || 1;
      if (isLeader !== undefined) {
        if (isLeader) {
          for (const p of docMap.values()) p.isLeader = false;
        }
        participant.isLeader = Boolean(isLeader);
      }
      broadcastPresence(key);
    }

    if (participant?.isLeader || isLeader) {
      if (activePage !== undefined) {
        db.prepare(
          'UPDATE reading_sessions SET active_page = ? WHERE document_id = ? AND is_active = 1'
        ).run(Number(activePage) || 1, Number(key));
      }
      socket.to(`doc:${key}`).emit('circle:sync-state', {
        documentId: Number(key),
        leaderName: participant?.displayName || 'Circle Leader',
        leaderId: participant?.userId,
        activePage: Number(activePage) || 1,
        scrollRatio: Number(scrollRatio) || 0
      });
    }
  });

  socket.on('circle:focus-passage', ({ documentId, passageId, pageNumber }) => {
    const key = String(documentId || socket.data.documentId || '');
    if (!key) return;
    const docMap = roomPresence.get(key);
    const participant = docMap?.get(socket.id);
    if (participant) {
      participant.focusPassageId = passageId || null;
      if (pageNumber !== undefined) participant.currentPage = Number(pageNumber) || 1;
      broadcastPresence(key);
    }
  });

  socket.on('disconnect', () => {
    const key = socket.data.documentId;
    if (!key) return;
    const docMap = roomPresence.get(key);
    if (docMap) {
      docMap.delete(socket.id);
      if (docMap.size === 0) roomPresence.delete(key);
      broadcastPresence(key);
    }
  });
});

// --- Health ---
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'marginalia-backend' });
});

// --- Auth & 4-Role RBAC ---
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }
  const user = db
    .prepare('SELECT * FROM users WHERE username = ? OR email = ?')
    .get(username.trim(), username.trim());

  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid credentials.' });
  }

  const token = createSession(user.id);
  res.json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/demo-switch', (req, res) => {
  const { role } = req.body || {};
  if (!['owner', 'reader', 'reviewer', 'guest'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role. Must be owner, reader, reviewer, or guest.' });
  }
  const user = db.prepare('SELECT * FROM users WHERE role = ? ORDER BY id ASC LIMIT 1').get(role);
  if (!user) {
    return res.status(404).json({ error: `No demo user found for role '${role}'.` });
  }
  const token = createSession(user.id);
  res.json({ token, user: sanitizeUser(user) });
});

app.get('/api/auth/me', (req, res) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Not authenticated.' });
  }
  res.json({ user: req.user });
});

// --- Documents & Scriptorium ---
function computeReadingDebt() {
  const docs = db.prepare('SELECT * FROM documents').all();
  let totalPages = 0;
  let pagesRead = 0;
  let unreadPages = 0;
  let estimatedMinutesRemaining = 0;
  let inProgressCount = 0;
  let unreadCount = 0;
  let completedCount = 0;

  for (const doc of docs) {
    totalPages += doc.total_pages;
    const completedRatio = Math.min(1, Math.max(0, (doc.reading_progress_pct || 0) / 100));
    const docPagesDone = Math.round(doc.total_pages * completedRatio);
    const docPagesLeft = Math.max(0, doc.total_pages - docPagesDone);

    pagesRead += docPagesDone;
    unreadPages += docPagesLeft;
    estimatedMinutesRemaining += Math.round((doc.estimated_minutes || 20) * (1 - completedRatio));

    if (doc.status === 'reading') inProgressCount += 1;
    else if (doc.status === 'unread') unreadCount += 1;
    else if (doc.status === 'completed') completedCount += 1;
  }

  const totalDocs = docs.length;
  const completionRatio = totalPages > 0 ? Math.round((pagesRead / totalPages) * 100) : 0;

  return {
    total_documents: totalDocs,
    total_pages: totalPages,
    pages_read: pagesRead,
    unread_pages: unreadPages,
    estimated_minutes_remaining: estimatedMinutesRemaining,
    estimated_hours_remaining: Number((estimatedMinutesRemaining / 60).toFixed(1)),
    papers_in_progress: inProgressCount,
    papers_unread: unreadCount,
    papers_completed: completedCount,
    completion_ratio_pct: completionRatio,
    weekly_pace_pages: Math.max(12, pagesRead * 2)
  };
}

app.get('/api/documents', (_req, res) => {
  const docs = db
    .prepare(
      `SELECT
         d.*,
         l.name AS library_name,
         (SELECT COUNT(*) FROM annotations a WHERE a.document_id = d.id) AS annotation_count,
         (SELECT COUNT(*) FROM annotations a WHERE a.document_id = d.id AND a.note_type = 'Question') AS question_count,
         (SELECT COUNT(*) FROM annotations a WHERE a.document_id = d.id AND a.note_type = 'Claim') AS claim_count,
         (SELECT COUNT(*) FROM annotations a WHERE a.document_id = d.id AND a.note_type = 'Counter-evidence') AS counter_count,
         (SELECT COUNT(*) FROM annotations a WHERE a.document_id = d.id AND a.note_type = 'Method') AS method_count,
         (SELECT p.content_text FROM passages p WHERE p.document_id = d.id ORDER BY p.sort_order ASC LIMIT 1) AS excerpt
       FROM documents d
       JOIN libraries l ON l.id = d.library_id
       ORDER BY d.id ASC`
    )
    .all();

  res.json({
    documents: docs,
    reading_debt: computeReadingDebt()
  });
});

app.get('/api/documents/:id', (req, res) => {
  const docId = Number(req.params.id);
  const doc = db
    .prepare(
      `SELECT d.*, l.name AS library_name
       FROM documents d
       JOIN libraries l ON l.id = d.library_id
       WHERE d.id = ?`
    )
    .get(docId);

  if (!doc) {
    return res.status(404).json({ error: 'Manuscript not found.' });
  }

  const passages = db
    .prepare('SELECT * FROM passages WHERE document_id = ? ORDER BY sort_order ASC, page_number ASC')
    .all(docId);

  const annotations = db
    .prepare(
      `SELECT a.*,
              u.display_name AS author_name,
              u.role AS author_role,
              u.avatar_color AS author_color,
              ru.display_name AS resolved_by_name
       FROM annotations a
       JOIN users u ON u.id = a.author_id
       LEFT JOIN users ru ON ru.id = a.resolved_by
       WHERE a.document_id = ?
       ORDER BY a.passage_id ASC, a.start_offset ASC`
    )
    .all(docId);

  const replies = db
    .prepare(
      `SELECT r.*, u.display_name AS author_name, u.role AS author_role, u.avatar_color AS author_color
       FROM thread_replies r
       JOIN users u ON u.id = r.author_id
       WHERE r.annotation_id IN (SELECT id FROM annotations WHERE document_id = ?)
       ORDER BY r.id ASC`
    )
    .all(docId);

  const reactionRows = db
    .prepare(
      `SELECT annotation_id, user_id, glyph
       FROM reactions
       WHERE annotation_id IN (SELECT id FROM annotations WHERE document_id = ?)
       ORDER BY id ASC`
    )
    .all(docId);

  const repliesByAnnotation = new Map();
  for (const r of replies) {
    if (!repliesByAnnotation.has(r.annotation_id)) {
      repliesByAnnotation.set(r.annotation_id, []);
    }
    repliesByAnnotation.get(r.annotation_id).push(r);
  }

  const reactionsByAnnotation = new Map();
  for (const rx of reactionRows) {
    if (!reactionsByAnnotation.has(rx.annotation_id)) {
      reactionsByAnnotation.set(rx.annotation_id, []);
    }
    reactionsByAnnotation.get(rx.annotation_id).push({ user_id: rx.user_id, glyph: rx.glyph });
  }

  const enrichedAnnotations = annotations.map((a) => ({
    ...a,
    replies: repliesByAnnotation.get(a.id) || [],
    reactions: reactionsByAnnotation.get(a.id) || []
  }));

  res.json({
    document: doc,
    passages,
    annotations: enrichedAnnotations
  });
});

app.post('/api/documents', requireAuth, requireRole('owner', 'reader'), (req, res) => {
  const {
    title,
    authors,
    year,
    venue = 'Working Manuscript',
    doi = '',
    bibtex_key = '',
    spine_color = '#9E3B2E',
    pages,
    raw_text
  } = req.body || {};

  if (!title || !authors) {
    return res.status(400).json({ error: 'Title and authors are required.' });
  }

  const library = db.prepare('SELECT id FROM libraries ORDER BY id ASC LIMIT 1').get();
  if (!library) {
    return res.status(500).json({ error: 'No research library initialized.' });
  }

  let normalizedPages = [];
  if (Array.isArray(pages) && pages.length > 0) {
    normalizedPages = pages
      .map((p, idx) => ({
        page_number: Number(p.page_number) || idx + 1,
        section_title: (p.section_title || `Page ${idx + 1}`).trim(),
        content_text: String(p.content_text || '').trim()
      }))
      .filter((p) => p.content_text.length > 0);
  } else if (typeof raw_text === 'string' && raw_text.trim().length > 0) {
    // Split pasted text into clean manuscript pages (~1400 chars or double-newline paragraphs)
    const paragraphs = raw_text
      .trim()
      .split(/\n{2,}/)
      .map((s) => s.trim())
      .filter(Boolean);

    let buffer = '';
    let pageNum = 1;
    for (const para of paragraphs) {
      if (buffer.length > 0 && buffer.length + para.length > 1400) {
        normalizedPages.push({
          page_number: pageNum,
          section_title: `Folio ${pageNum}`,
          content_text: buffer
        });
        pageNum += 1;
        buffer = para;
      } else {
        buffer = buffer ? `${buffer}\n\n${para}` : para;
      }
    }
    if (buffer) {
      normalizedPages.push({
        page_number: pageNum,
        section_title: `Folio ${pageNum}`,
        content_text: buffer
      });
    }
  }

  if (normalizedPages.length === 0) {
    return res.status(400).json({ error: 'Provide either extracted PDF pages or manuscript text.' });
  }

  const totalPages = normalizedPages.length;
  const wordCount = normalizedPages.reduce((acc, p) => acc + p.content_text.split(/\s+/).length, 0);
  const estimatedMinutes = Math.max(5, Math.ceil(wordCount / 180));
  const safeYear = Number(year) || new Date().getFullYear();
  const safeBibtex =
    bibtex_key.trim() ||
    `${String(authors).split(/[^a-zA-Z]/).filter(Boolean)[0]?.toLowerCase() || 'scholar'}${safeYear}`;

  const docId = db
    .prepare(
      `INSERT INTO documents (
         library_id, title, authors, year, venue, doi, bibtex_key,
         spine_color, total_pages, current_page, reading_progress_pct,
         estimated_minutes, status
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, 'unread')`
    )
    .run(
      library.id,
      title.trim(),
      authors.trim(),
      safeYear,
      venue.trim(),
      doi.trim(),
      safeBibtex,
      spine_color,
      totalPages,
      estimatedMinutes
    ).lastInsertRowid;

  const insertPassage = db.prepare(
    'INSERT INTO passages (document_id, page_number, section_title, content_text, sort_order) VALUES (?, ?, ?, ?, ?)'
  );

  normalizedPages.forEach((p, idx) => {
    insertPassage.run(docId, p.page_number, p.section_title, p.content_text, idx + 1);
  });

  const createdDoc = db.prepare('SELECT * FROM documents WHERE id = ?').get(docId);
  res.status(201).json({ document: createdDoc });
});

app.patch('/api/documents/:id/progress', requireAuth, (req, res) => {
  const docId = Number(req.params.id);
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(docId);
  if (!doc) {
    return res.status(404).json({ error: 'Manuscript not found.' });
  }

  const currentPage = Math.min(
    doc.total_pages,
    Math.max(1, Number(req.body?.current_page) || doc.current_page)
  );

  let pct =
    req.body?.reading_progress_pct !== undefined
      ? Math.min(100, Math.max(0, Math.round(Number(req.body.reading_progress_pct))))
      : Math.round((currentPage / doc.total_pages) * 100);

  let status = req.body?.status;
  if (!['unread', 'reading', 'completed'].includes(status)) {
    if (pct >= 100) status = 'completed';
    else if (pct > 0) status = 'reading';
    else status = 'unread';
  }

  db.prepare(
    `UPDATE documents
     SET current_page = ?, reading_progress_pct = ?, status = ?
     WHERE id = ?`
  ).run(currentPage, pct, status, docId);

  const updated = db.prepare('SELECT * FROM documents WHERE id = ?').get(docId);
  res.json({ document: updated, reading_debt: computeReadingDebt() });
});

app.get('/api/reading-debt', (_req, res) => {
  res.json(computeReadingDebt());
});

// --- Phase 2: Annotations, Threads & Reactions ---
const VALID_NOTE_TYPES = ['Question', 'Claim', 'Counter-evidence', 'Method'];
const VALID_GLYPHS = ['☞', '✦', '⚖', '❓'];

function getEnrichedAnnotation(annotationId) {
  const ann = db
    .prepare(
      `SELECT a.*,
              u.display_name AS author_name,
              u.role AS author_role,
              u.avatar_color AS author_color,
              ru.display_name AS resolved_by_name
       FROM annotations a
       JOIN users u ON u.id = a.author_id
       LEFT JOIN users ru ON ru.id = a.resolved_by
       WHERE a.id = ?`
    )
    .get(annotationId);
  if (!ann) return null;

  const replies = db
    .prepare(
      `SELECT r.*, u.display_name AS author_name, u.role AS author_role, u.avatar_color AS author_color
       FROM thread_replies r
       JOIN users u ON u.id = r.author_id
       WHERE r.annotation_id = ?
       ORDER BY r.id ASC`
    )
    .all(annotationId);

  const reactions = db
    .prepare('SELECT user_id, glyph FROM reactions WHERE annotation_id = ? ORDER BY id ASC')
    .all(annotationId);

  return { ...ann, replies, reactions };
}

app.post('/api/annotations', requireAuth, requireRole('owner', 'reader', 'reviewer'), (req, res) => {
  const {
    document_id,
    passage_id,
    side = 'right',
    note_type,
    start_offset,
    end_offset,
    quote_text,
    quote_fingerprint,
    body_text
  } = req.body || {};

  if (!document_id || !passage_id || !body_text?.trim() || !quote_text?.trim()) {
    return res.status(400).json({ error: 'document_id, passage_id, quote_text, and body_text are required.' });
  }
  if (!VALID_NOTE_TYPES.includes(note_type)) {
    return res.status(400).json({ error: `Invalid note_type. Must be one of: ${VALID_NOTE_TYPES.join(', ')}` });
  }
  if (!['left', 'right'].includes(side)) {
    return res.status(400).json({ error: "Invalid side. Must be 'left' or 'right'." });
  }

  const passage = db
    .prepare('SELECT id, document_id FROM passages WHERE id = ? AND document_id = ?')
    .get(Number(passage_id), Number(document_id));
  if (!passage) {
    return res.status(404).json({ error: 'Passage not found for this document.' });
  }

  const safeStart = Math.max(0, Number(start_offset) || 0);
  const safeEnd = Math.max(safeStart, Number(end_offset) || safeStart + quote_text.length);
  const fingerprint =
    quote_fingerprint?.trim() ||
    crypto.createHash('sha256').update(quote_text.trim().toLowerCase()).digest('hex').slice(0, 16);

  const annId = db
    .prepare(
      `INSERT INTO annotations (
         document_id, passage_id, author_id, side, note_type,
         start_offset, end_offset, quote_text, quote_fingerprint, body_text
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      Number(document_id),
      Number(passage_id),
      req.user.id,
      side,
      note_type,
      safeStart,
      safeEnd,
      quote_text,
      fingerprint,
      body_text.trim()
    ).lastInsertRowid;

  const created = getEnrichedAnnotation(annId);
  io.to(`doc:${document_id}`).emit('annotation:created', created);
  res.status(201).json({ annotation: created });
});

app.patch('/api/annotations/:id', requireAuth, (req, res) => {
  const annId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM annotations WHERE id = ?').get(annId);
  if (!existing) {
    return res.status(404).json({ error: 'Annotation not found.' });
  }

  if (existing.author_id !== req.user.id && req.user.role !== 'owner') {
    return res.status(403).json({ error: 'Forbidden: only the author or an owner can edit this annotation.' });
  }

  const bodyText = req.body?.body_text !== undefined ? String(req.body.body_text).trim() : existing.body_text;
  const noteType = req.body?.note_type !== undefined ? req.body.note_type : existing.note_type;
  const side = req.body?.side !== undefined ? req.body.side : existing.side;

  if (!bodyText) {
    return res.status(400).json({ error: 'body_text cannot be empty.' });
  }
  if (!VALID_NOTE_TYPES.includes(noteType)) {
    return res.status(400).json({ error: 'Invalid note_type.' });
  }
  if (!['left', 'right'].includes(side)) {
    return res.status(400).json({ error: 'Invalid side.' });
  }

  db.prepare('UPDATE annotations SET body_text = ?, note_type = ?, side = ? WHERE id = ?').run(
    bodyText,
    noteType,
    side,
    annId
  );

  const updated = getEnrichedAnnotation(annId);
  io.to(`doc:${existing.document_id}`).emit('annotation:updated', updated);
  res.json({ annotation: updated });
});

app.patch('/api/annotations/:id/resolve', requireAuth, (req, res) => {
  const annId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM annotations WHERE id = ?').get(annId);
  if (!existing) {
    return res.status(404).json({ error: 'Annotation not found.' });
  }

  const canResolve =
    req.user.role === 'owner' || req.user.role === 'reviewer' || existing.author_id === req.user.id;
  if (!canResolve) {
    return res.status(403).json({
      error: 'Forbidden: only owner, reviewer, or the annotation author can toggle resolution.'
    });
  }

  const nextResolved = existing.resolved ? 0 : 1;
  const resolvedBy = nextResolved ? req.user.id : null;

  db.prepare('UPDATE annotations SET resolved = ?, resolved_by = ? WHERE id = ?').run(
    nextResolved,
    resolvedBy,
    annId
  );

  const updated = getEnrichedAnnotation(annId);
  io.to(`doc:${existing.document_id}`).emit('annotation:updated', updated);
  res.json({ annotation: updated });
});

app.delete('/api/annotations/:id', requireAuth, (req, res) => {
  const annId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM annotations WHERE id = ?').get(annId);
  if (!existing) {
    return res.status(404).json({ error: 'Annotation not found.' });
  }

  if (existing.author_id !== req.user.id && req.user.role !== 'owner') {
    return res.status(403).json({ error: 'Forbidden: only the author or an owner can delete this annotation.' });
  }

  db.prepare('DELETE FROM annotations WHERE id = ?').run(annId);
  io.to(`doc:${existing.document_id}`).emit('annotation:deleted', { id: annId });
  res.json({ deleted: true, id: annId });
});

app.post('/api/annotations/:id/replies', requireAuth, requireRole('owner', 'reader', 'reviewer'), (req, res) => {
  const annId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM annotations WHERE id = ?').get(annId);
  if (!existing) {
    return res.status(404).json({ error: 'Annotation not found.' });
  }

  const bodyText = String(req.body?.body_text || '').trim();
  if (!bodyText) {
    return res.status(400).json({ error: 'Reply body_text is required.' });
  }

  const replyId = db
    .prepare('INSERT INTO thread_replies (annotation_id, author_id, body_text) VALUES (?, ?, ?)')
    .run(annId, req.user.id, bodyText).lastInsertRowid;

  const reply = db
    .prepare(
      `SELECT r.*, u.display_name AS author_name, u.role AS author_role, u.avatar_color AS author_color
       FROM thread_replies r
       JOIN users u ON u.id = r.author_id
       WHERE r.id = ?`
    )
    .get(replyId);

  const updated = getEnrichedAnnotation(annId);
  io.to(`doc:${existing.document_id}`).emit('annotation:replied', {
    annotation_id: annId,
    reply,
    annotation: updated
  });
  res.status(201).json({ reply, annotation: updated });
});

app.post('/api/annotations/:id/reactions', requireAuth, requireRole('owner', 'reader', 'reviewer'), (req, res) => {
  const annId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM annotations WHERE id = ?').get(annId);
  if (!existing) {
    return res.status(404).json({ error: 'Annotation not found.' });
  }

  const glyph = String(req.body?.glyph || '').trim();
  if (!VALID_GLYPHS.includes(glyph)) {
    return res.status(400).json({ error: `Invalid glyph. Must be one of: ${VALID_GLYPHS.join(' ')}` });
  }

  const existingReaction = db
    .prepare('SELECT id FROM reactions WHERE annotation_id = ? AND user_id = ? AND glyph = ?')
    .get(annId, req.user.id, glyph);

  if (existingReaction) {
    db.prepare('DELETE FROM reactions WHERE id = ?').run(existingReaction.id);
  } else {
    db.prepare('INSERT INTO reactions (annotation_id, user_id, glyph) VALUES (?, ?, ?)').run(
      annId,
      req.user.id,
      glyph
    );
  }

  const updated = getEnrichedAnnotation(annId);
  io.to(`doc:${existing.document_id}`).emit('annotation:updated', updated);
  res.json({ annotation: updated });
});

// --- Phase 4: Live Reading Sessions ---
app.get('/api/reading-sessions/:documentId', (req, res) => {
  const docId = Number(req.params.documentId);
  const session = db
    .prepare(
      `SELECT rs.*, u.display_name AS host_name, u.role AS host_role, u.avatar_color AS host_color
       FROM reading_sessions rs
       JOIN users u ON u.id = rs.host_id
       WHERE rs.document_id = ? AND rs.is_active = 1
       ORDER BY rs.id DESC
       LIMIT 1`
    )
    .get(docId);

  res.json({
    session: session || null,
    participants: getRoomParticipants(docId)
  });
});

app.post('/api/reading-sessions', requireAuth, (req, res) => {
  const documentId = Number(req.body?.document_id);
  const activePage = Number(req.body?.active_page) || 1;
  if (!documentId) {
    return res.status(400).json({ error: 'document_id is required.' });
  }

  const doc = db.prepare('SELECT id FROM documents WHERE id = ?').get(documentId);
  if (!doc) {
    return res.status(404).json({ error: 'Manuscript not found.' });
  }

  let session = db
    .prepare(
      `SELECT rs.*, u.display_name AS host_name, u.role AS host_role, u.avatar_color AS host_color
       FROM reading_sessions rs
       JOIN users u ON u.id = rs.host_id
       WHERE rs.document_id = ? AND rs.is_active = 1
       ORDER BY rs.id DESC
       LIMIT 1`
    )
    .get(documentId);

  if (!session) {
    if (req.user.role === 'guest') {
      return res.status(403).json({
        error: 'Guests can join an active Reading Circle as observers, but cannot start a new one.'
      });
    }
    const sessionId = db
      .prepare(
        'INSERT INTO reading_sessions (document_id, host_id, active_page, is_active) VALUES (?, ?, ?, 1)'
      )
      .run(documentId, req.user.id, activePage).lastInsertRowid;

    session = db
      .prepare(
        `SELECT rs.*, u.display_name AS host_name, u.role AS host_role, u.avatar_color AS host_color
         FROM reading_sessions rs
         JOIN users u ON u.id = rs.host_id
         WHERE rs.id = ?`
      )
      .get(sessionId);

    io.to(`doc:${documentId}`).emit('circle:session-started', { session });
  }

  res.status(201).json({
    session,
    participants: getRoomParticipants(documentId)
  });
});

app.patch('/api/reading-sessions/:id/end', requireAuth, (req, res) => {
  const sessionId = Number(req.params.id);
  const session = db.prepare('SELECT * FROM reading_sessions WHERE id = ?').get(sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Reading session not found.' });
  }

  if (session.host_id !== req.user.id && req.user.role !== 'owner') {
    return res.status(403).json({ error: 'Only the circle host or owner can end this session.' });
  }

  db.prepare('UPDATE reading_sessions SET is_active = 0 WHERE id = ?').run(sessionId);
  io.to(`doc:${session.document_id}`).emit('circle:session-ended', { sessionId });
  res.json({ ended: true, id: sessionId });
});

// --- Phase 5: Citation Graph, Contradiction Detection & Synthesis Export ---
const VALID_RELATION_TYPES = ['supports', 'extends', 'contradicts', 'cites'];
const VALID_ADJUDICATIONS = ['open', 'empirical_refutation', 'scope_boundary', 'resolved'];

app.get('/api/citations/graph', (_req, res) => {
  const nodes = db
    .prepare(
      `SELECT
         d.id, d.title, d.authors, d.year, d.venue, d.spine_color,
         d.reading_progress_pct, d.bibtex_key, d.doi,
         (SELECT COUNT(*) FROM annotations a WHERE a.document_id = d.id) AS annotation_count
       FROM documents d
       ORDER BY d.id ASC`
    )
    .all();

  const edges = db
    .prepare(
      `SELECT c.*,
              sd.title AS source_title,
              td.title AS target_title
       FROM citations c
       JOIN documents sd ON sd.id = c.source_doc_id
       JOIN documents td ON td.id = c.target_doc_id
       ORDER BY c.id ASC`
    )
    .all();

  res.json({ nodes, edges });
});

app.post('/api/citations', requireAuth, requireRole('owner', 'reader', 'reviewer'), (req, res) => {
  const { source_doc_id, target_doc_id, relation_type, note = '' } = req.body || {};
  const srcId = Number(source_doc_id);
  const tgtId = Number(target_doc_id);

  if (!srcId || !tgtId || srcId === tgtId) {
    return res.status(400).json({ error: 'Select two distinct manuscripts to link.' });
  }
  if (!VALID_RELATION_TYPES.includes(relation_type)) {
    return res.status(400).json({ error: `Invalid relation_type. Must be one of: ${VALID_RELATION_TYPES.join(', ')}` });
  }

  const citationId = db
    .prepare(
      'INSERT INTO citations (source_doc_id, target_doc_id, relation_type, note) VALUES (?, ?, ?, ?)'
    )
    .run(srcId, tgtId, relation_type, String(note || '').trim()).lastInsertRowid;

  const created = db
    .prepare(
      `SELECT c.*, sd.title AS source_title, td.title AS target_title
       FROM citations c
       JOIN documents sd ON sd.id = c.source_doc_id
       JOIN documents td ON td.id = c.target_doc_id
       WHERE c.id = ?`
    )
    .get(citationId);

  res.status(201).json({ citation: created });
});

app.delete('/api/citations/:id', requireAuth, requireRole('owner', 'reviewer'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id FROM citations WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Citation edge not found.' });
  }
  db.prepare('DELETE FROM citations WHERE id = ?').run(id);
  res.json({ deleted: true, id });
});

const STOP_WORDS = new Set([
  'about', 'above', 'across', 'after', 'again', 'against', 'all', 'almost', 'alone', 'along',
  'already', 'also', 'although', 'always', 'among', 'and', 'another', 'any', 'are', 'around',
  'because', 'been', 'before', 'being', 'between', 'both', 'but', 'can', 'could', 'does',
  'during', 'each', 'either', 'enough', 'even', 'every', 'for', 'from', 'further', 'have',
  'having', 'here', 'however', 'into', 'its', 'just', 'less', 'more', 'most', 'much', 'must',
  'neither', 'never', 'only', 'other', 'over', 'same', 'several', 'should', 'since', 'some',
  'such', 'than', 'that', 'the', 'their', 'them', 'then', 'there', 'these', 'they', 'this',
  'those', 'through', 'under', 'until', 'using', 'very', 'was', 'were', 'what', 'when',
  'where', 'which', 'while', 'with', 'without', 'would', 'their', 'paper', 'study', 'show'
]);

function extractKeywords(text) {
  return new Set(
    String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !STOP_WORDS.has(w))
  );
}

app.get('/api/contradictions', (_req, res) => {
  const docs = db.prepare('SELECT * FROM documents ORDER BY id ASC').all();
  const docMap = new Map(docs.map((d) => [d.id, d]));

  const annotations = db
    .prepare(
      `SELECT a.*, p.page_number, p.section_title, u.display_name AS author_name
       FROM annotations a
       JOIN passages p ON p.id = a.passage_id
       JOIN users u ON u.id = a.author_id
       ORDER BY a.id ASC`
    )
    .all();

  const adjudications = db
    .prepare(
      `SELECT ca.*, u.display_name AS adjudicator_name
       FROM contradiction_adjudications ca
       LEFT JOIN users u ON u.id = ca.adjudicated_by`
    )
    .all();
  const adjMap = new Map(adjudications.map((a) => [a.key, a]));

  const contradictions = [];
  const seenPairs = new Set();

  // 1. Explicit 'contradicts' citation edges
  const explicitEdges = db
    .prepare("SELECT * FROM citations WHERE relation_type = 'contradicts' ORDER BY id ASC")
    .all();

  function pickBestMatchingAnnotation(docId, refText, preferredTypes) {
    const candidates = annotations.filter((a) => a.document_id === docId);
    if (candidates.length === 0) return null;
    const refTerms = extractKeywords(refText);
    let best = null;
    let bestScore = -1;
    for (const cand of candidates) {
      const candTerms = extractKeywords(`${cand.quote_text} ${cand.body_text}`);
      let score = 0;
      for (const t of refTerms) {
        if (candTerms.has(t)) score += 2;
      }
      if (preferredTypes.includes(cand.note_type)) score += 0.5;
      if (score > bestScore) {
        bestScore = score;
        best = cand;
      }
    }
    return best;
  }

  for (const edge of explicitEdges) {
    const sourceDoc = docMap.get(edge.source_doc_id);
    const targetDoc = docMap.get(edge.target_doc_id);
    if (!sourceDoc || !targetDoc) continue;

    const sharedAnn = edge.shared_annotation_id
      ? annotations.find((a) => a.id === edge.shared_annotation_id)
      : null;
    const refText = `${edge.note || ''} ${sharedAnn?.quote_text || ''} ${sharedAnn?.body_text || ''}`;

    const targetClaim =
      (sharedAnn && sharedAnn.document_id === targetDoc.id ? sharedAnn : null) ||
      pickBestMatchingAnnotation(targetDoc.id, refText, ['Claim', 'Counter-evidence']);

    const sourceCounter =
      (sharedAnn && sharedAnn.document_id === sourceDoc.id ? sharedAnn : null) ||
      pickBestMatchingAnnotation(sourceDoc.id, refText, ['Counter-evidence', 'Claim']);

    const key = `cit-${edge.id}`;
    const adj = adjMap.get(key);

    if (targetClaim && sourceCounter) {
      seenPairs.add(`${targetClaim.id}:${sourceCounter.id}`);
      seenPairs.add(`${sourceCounter.id}:${targetClaim.id}`);
    }

    contradictions.push({
      key,
      source: 'explicit_citation',
      confidence: 96,
      summary: edge.note || `${sourceDoc.authors} contradicts ${targetDoc.authors}.`,
      adjudication_status: adj?.status || 'open',
      adjudication_note: adj?.note || '',
      adjudicator_name: adj?.adjudicator_name || null,
      claim: {
        document_id: targetDoc.id,
        document_title: targetDoc.title,
        authors: targetDoc.authors,
        year: targetDoc.year,
        page_number: targetClaim?.page_number || 1,
        quote_text: targetClaim?.quote_text || targetDoc.title,
        note_body: targetClaim?.body_text || 'Primary claim in target manuscript.',
        author_name: targetClaim?.author_name || 'Circle'
      },
      counter: {
        document_id: sourceDoc.id,
        document_title: sourceDoc.title,
        authors: sourceDoc.authors,
        year: sourceDoc.year,
        page_number: sourceCounter?.page_number || 1,
        quote_text: sourceCounter?.quote_text || sourceDoc.title,
        note_body: sourceCounter?.body_text || edge.note,
        author_name: sourceCounter?.author_name || 'Circle'
      }
    });
  }

  // 2. Cross-paper Claim vs Counter-evidence heuristic term overlap
  const claims = annotations.filter((a) => a.note_type === 'Claim');
  const counters = annotations.filter((a) => a.note_type === 'Counter-evidence');

  for (const cl of claims) {
    const clTerms = extractKeywords(`${cl.quote_text} ${cl.body_text}`);
    for (const ce of counters) {
      if (cl.document_id === ce.document_id) continue;
      if (seenPairs.has(`${cl.id}:${ce.id}`)) continue;

      const ceTerms = extractKeywords(`${ce.quote_text} ${ce.body_text}`);
      const shared = [...clTerms].filter((t) => ceTerms.has(t));
      if (shared.length >= 2) {
        const clDoc = docMap.get(cl.document_id);
        const ceDoc = docMap.get(ce.document_id);
        if (!clDoc || !ceDoc) continue;

        const key = `pair-${cl.id}-${ce.id}`;
        const adj = adjMap.get(key);
        const confidence = Math.min(92, 58 + shared.length * 9);

        contradictions.push({
          key,
          source: 'lexical_overlap',
          confidence,
          shared_terms: shared.slice(0, 6),
          summary: `Shared terms (${shared.slice(0, 4).join(', ')}) link a Claim in ${clDoc.authors} with Counter-evidence in ${ceDoc.authors}.`,
          adjudication_status: adj?.status || 'open',
          adjudication_note: adj?.note || '',
          adjudicator_name: adj?.adjudicator_name || null,
          claim: {
            document_id: clDoc.id,
            document_title: clDoc.title,
            authors: clDoc.authors,
            year: clDoc.year,
            page_number: cl.page_number,
            quote_text: cl.quote_text,
            note_body: cl.body_text,
            author_name: cl.author_name
          },
          counter: {
            document_id: ceDoc.id,
            document_title: ceDoc.title,
            authors: ceDoc.authors,
            year: ceDoc.year,
            page_number: ce.page_number,
            quote_text: ce.quote_text,
            note_body: ce.body_text,
            author_name: ce.author_name
          }
        });
      }
    }
  }

  res.json({
    contradictions,
    total_papers: docs.length
  });
});

app.patch('/api/contradictions/:key/adjudicate', requireAuth, requireRole('owner', 'reviewer'), (req, res) => {
  const key = String(req.params.key || '').trim();
  const status = String(req.body?.status || '').trim();
  const note = String(req.body?.note || '').trim();

  if (!key) {
    return res.status(400).json({ error: 'Contradiction key is required.' });
  }
  if (!VALID_ADJUDICATIONS.includes(status)) {
    return res.status(400).json({ error: `Invalid status. Must be one of: ${VALID_ADJUDICATIONS.join(', ')}` });
  }

  db.prepare(
    `INSERT INTO contradiction_adjudications (key, status, note, adjudicated_by, updated_at)
     VALUES (?, ?, ?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET
       status = excluded.status,
       note = excluded.note,
       adjudicated_by = excluded.adjudicated_by,
       updated_at = datetime('now')`
  ).run(key, status, note, req.user.id);

  res.json({
    key,
    status,
    note,
    adjudicator_name: req.user.display_name
  });
});

function escapeLatex(str) {
  return String(str || '')
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/([&%$#_{}])/g, '\\$1')
    .replace(/~/g, '\\textasciitilde{}')
    .replace(/\^/g, '\\textasciicircum{}');
}

app.post('/api/synthesis/export', (req, res) => {
  const {
    docIds = [],
    noteTypes = ['Question', 'Claim', 'Counter-evidence', 'Method'],
    includeResolved = true,
    includeReplies = true,
    format = 'markdown',
    title = 'Marginalia Research Synthesis'
  } = req.body || {};

  const docs = db.prepare('SELECT * FROM documents ORDER BY id ASC').all();
  const selectedDocs =
    Array.isArray(docIds) && docIds.length > 0
      ? docs.filter((d) => docIds.map(Number).includes(d.id))
      : docs;

  const selectedDocIds = selectedDocs.map((d) => d.id);
  const allAnnotations = db
    .prepare(
      `SELECT a.*, p.page_number, u.display_name AS author_name
       FROM annotations a
       JOIN passages p ON p.id = a.passage_id
       JOIN users u ON u.id = a.author_id
       ORDER BY a.document_id ASC, p.page_number ASC, a.start_offset ASC`
    )
    .all();

  const filteredAnnotations = allAnnotations.filter(
    (a) =>
      selectedDocIds.includes(a.document_id) &&
      noteTypes.includes(a.note_type) &&
      (includeResolved || !a.resolved)
  );

  const replies = includeReplies
    ? db
        .prepare(
          `SELECT r.*, u.display_name AS author_name
           FROM thread_replies r
           JOIN users u ON u.id = r.author_id
           ORDER BY r.id ASC`
        )
        .all()
    : [];

  const repliesMap = new Map();
  for (const r of replies) {
    if (!repliesMap.has(r.annotation_id)) repliesMap.set(r.annotation_id, []);
    repliesMap.get(r.annotation_id).push(r);
  }

  let content = '';
  let filename = 'marginalia-synthesis.md';
  const safeSlug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'synthesis';

  if (format === 'bibtex') {
    filename = `${safeSlug}.bib`;
    content = selectedDocs
      .map(
        (d) =>
          `@article{${d.bibtex_key || `doc${d.id}`},\n` +
          `  title   = {${d.title}},\n` +
          `  author  = {${d.authors}},\n` +
          `  year    = {${d.year}},\n` +
          `  journal = {${d.venue || 'Working Manuscript'}},\n` +
          (d.doi ? `  doi     = {${d.doi}},\n` : '') +
          `  note    = {Annotated in Marginalia (${filteredAnnotations.filter((a) => a.document_id === d.id).length} glosses)}\n` +
          `}`
      )
      .join('\n\n');
  } else if (format === 'latex') {
    filename = `${safeSlug}.tex`;
    const sections = selectedDocs
      .map((d) => {
        const docAnns = filteredAnnotations.filter((a) => a.document_id === d.id);
        const items = docAnns
          .map((a) => {
            const repList = repliesMap.get(a.id) || [];
            const repTex =
              repList.length > 0
                ? '\n    \\begin{itemize}\n' +
                  repList
                    .map((r) => `      \\item \\textbf{${escapeLatex(r.author_name)}:} ${escapeLatex(r.body_text)}`)
                    .join('\n') +
                  '\n    \\end{itemize}'
                : '';
            return (
              `  \\item \\textbf{[${escapeLatex(a.note_type)}]} ` +
              `\\textit{p.~${a.page_number}} (${escapeLatex(a.author_name)}): ` +
              `\`\`${escapeLatex(a.quote_text)}'' --- ${escapeLatex(a.body_text)}${repTex}`
            );
          })
          .join('\n');

        return (
          `\\section{${escapeLatex(d.title)}}\n` +
          `\\textit{${escapeLatex(d.authors)} (${d.year}), ${escapeLatex(d.venue)}.} ` +
          `\\cite{${d.bibtex_key || `doc${d.id}`}}\n\n` +
          (docAnns.length > 0
            ? `\\begin{itemize}\n${items}\n\\end{itemize}`
            : `\\textit{No matching margin glosses selected.}`)
        );
      })
      .join('\n\n');

    content =
      `\\documentclass[11pt]{article}\n` +
      `\\usepackage[utf8]{inputenc}\n` +
      `\\title{${escapeLatex(title)}}\n` +
      `\\date{\\today}\n\n` +
      `\\begin{document}\n\\maketitle\n\n${sections}\n\n\\end{document}\n`;
  } else {
    filename = `${safeSlug}.md`;
    const sections = selectedDocs
      .map((d) => {
        const docAnns = filteredAnnotations.filter((a) => a.document_id === d.id);
        const lines = docAnns
          .map((a) => {
            const repList = repliesMap.get(a.id) || [];
            const repMd = repList
              .map((r) => `  - **${r.author_name}:** ${r.body_text}`)
              .join('\n');
            return (
              `- **[${a.note_type}]** *(Folio ${a.page_number} · ${a.author_name}${a.resolved ? ' · Sealed' : ''})*\n` +
              `  > "${a.quote_text}"\n\n` +
              `  ${a.body_text}` +
              (repMd ? `\n${repMd}` : '')
            );
          })
          .join('\n\n');

        return (
          `## ${d.title}\n` +
          `*${d.authors} (${d.year}) — ${d.venue}* (\`@${d.bibtex_key || `doc${d.id}`}\`)\n\n` +
          (docAnns.length > 0 ? lines : '*No matching margin glosses selected.*')
        );
      })
      .join('\n\n---\n\n');

    content = `# ${title}\n\n*Compiled from ${selectedDocs.length} manuscripts and ${filteredAnnotations.length} margin glosses.*\n\n${sections}\n`;
  }

  res.json({
    content,
    filename,
    stats: {
      documents: selectedDocs.length,
      annotations: filteredAnnotations.length,
      replies: filteredAnnotations.reduce((acc, a) => acc + (repliesMap.get(a.id)?.length || 0), 0)
    }
  });
});

app.get('/api/synthesis', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT s.*, u.display_name AS author_name
       FROM synthesis_docs s
       JOIN users u ON u.id = s.created_by
       ORDER BY s.id DESC`
    )
    .all();
  res.json({ syntheses: rows });
});

app.post('/api/synthesis/save', requireAuth, requireRole('owner', 'reader', 'reviewer'), (req, res) => {
  const { title, content_md } = req.body || {};
  if (!title?.trim() || !content_md?.trim()) {
    return res.status(400).json({ error: 'title and content_md are required.' });
  }
  const lib = db.prepare('SELECT id FROM libraries ORDER BY id ASC LIMIT 1').get();
  const id = db
    .prepare('INSERT INTO synthesis_docs (library_id, title, content_md, created_by) VALUES (?, ?, ?, ?)')
    .run(lib.id, title.trim(), content_md, req.user.id).lastInsertRowid;

  const created = db
    .prepare(
      `SELECT s.*, u.display_name AS author_name
       FROM synthesis_docs s
       JOIN users u ON u.id = s.created_by
       WHERE s.id = ?`
    )
    .get(id);
  res.status(201).json({ synthesis: created });
});

const PORT = Number(process.env.PORT) || 3001;
server.listen(PORT, () => {
  console.log(`Marginalia backend listening on http://localhost:${PORT}`);
});
