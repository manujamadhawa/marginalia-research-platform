import crypto from 'node:crypto';
import { db } from './db.js';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function fingerprintQuote(text) {
  return crypto.createHash('sha256').update(text.trim().toLowerCase()).digest('hex').slice(0, 16);
}

export function seedDatabaseIfEmpty() {
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM users').get();
  if (count > 0) return;

  const passwordHash = hashPassword('password123');

  const insertUser = db.prepare(`
    INSERT INTO users (username, display_name, email, password_hash, role, avatar_color)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const elenaId = insertUser.run(
    'elena.vance',
    'Dr. Elena Vance',
    'elena.vance@scriptorium.org',
    passwordHash,
    'owner',
    '#9E3B2E'
  ).lastInsertRowid;

  const manujaId = insertUser.run(
    'manuja.madhawa',
    'Manuja Madhawa',
    'manuja.madhawa@scriptorium.org',
    passwordHash,
    'reader',
    '#2A4D9B'
  ).lastInsertRowid;

  const arjunaId = insertUser.run(
    'arjuna.silva',
    'Prof. Arjuna Silva',
    'arjuna.silva@scriptorium.org',
    passwordHash,
    'reviewer',
    '#2F5D46'
  ).lastInsertRowid;

  const guestId = insertUser.run(
    'visiting.scholar',
    'Visiting Scholar',
    'guest@scriptorium.org',
    passwordHash,
    'guest',
    '#7A6A55'
  ).lastInsertRowid;

  const libraryId = db.prepare(`
    INSERT INTO libraries (name, description, owner_id)
    VALUES (?, ?, ?)
  `).run(
    'AI & Distributed Scholarship Reading Circle',
    'A shared codex of foundational and emerging papers on epistemic provenance, distributed consensus, computational codicology, and automated contradiction detection.',
    elenaId
  ).lastInsertRowid;

  const insertDoc = db.prepare(`
    INSERT INTO documents (
      library_id, title, authors, year, venue, doi, bibtex_key,
      spine_color, total_pages, current_page, reading_progress_pct,
      estimated_minutes, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertPassage = db.prepare(`
    INSERT INTO passages (document_id, page_number, section_title, content_text, sort_order)
    VALUES (?, ?, ?, ?, ?)
  `);

  const papers = [
    {
      title: 'Provenance-Preserving Margin Graphs for Distributed Peer Review',
      authors: 'Vance, E., & Silva, A.',
      year: 2025,
      venue: 'Proceedings of Computational Epistemology',
      doi: '10.5555/comp-epist.2025.014',
      bibtex_key: 'vance2025provenance',
      spine_color: '#9E3B2E',
      total_pages: 4,
      current_page: 3,
      reading_progress_pct: 75,
      estimated_minutes: 32,
      status: 'reading',
      passages: [
        {
          page_number: 1,
          section_title: 'I. Introduction: The Lost Gloss',
          content_text:
            'Modern scientific publishing flattens the rich dialogic history of peer review into static PDF artifacts. In medieval scholastic manuscripts, the glossa ordinaria surrounded the primary text with layered commentary, cross-references, and explicit disputation markers. By contrast, contemporary review threads remain siloed in ephemeral email chains or proprietary editorial portals, severed from the exact sentences they interrogate. We propose a provenance-preserving margin graph that binds every scholarly claim, methodological critique, and counter-evidence note to stable character-offset anchors within the underlying manuscript.'
        },
        {
          page_number: 2,
          section_title: 'II. Deterministic Anchor Fingerprinting',
          content_text:
            'A central engineering challenge in collaborative annotation is anchor drift when preprints undergo minor copyediting. Rather than relying solely on brittle DOM XPaths, our protocol combines normalized character offsets with a 16-hex rolling context fingerprint. In empirical benchmarks across 1,400 revised arXiv preprints, deterministic anchor fingerprinting recovered 98.4% of margin glosses across minor typographic revisions without human intervention. Furthermore, synchronous consensus over annotation ordering ensures that concurrent reviewers observe identical margin topology.'
        },
        {
          page_number: 3,
          section_title: 'III. Typed Disputation & Automated Contradiction Recall',
          content_text:
            'Unstructured margin comments make cross-paper synthesis prohibitively expensive. We introduce a four-fold scholastic taxonomy—Question, Claim, Counter-evidence, and Method—paired with explicit inter-document citation edges. When two claims across separate manuscripts exhibit opposing polarity on shared methodological assumptions, our lightweight lexical-entailment classifier surfaces candidate contradictions with 91% recall in controlled evaluations. Reviewers can then adjudicate whether the tension reflects an empirical refutation or a scope boundary.'
        },
        {
          page_number: 4,
          section_title: 'IV. Conclusion & Open Archival Standards',
          content_text:
            'Restoring the margin as a first-class epistemic space transforms solitary reading into cumulative scholarship. Our reference implementation demonstrates that local-first SQLite storage coupled with lightweight WebSocket synchronization is sufficient for small-to-medium reading circles without cloud lock-in. Future work will explore cryptographic signing of reviewer attestations so that anonymous peer critiques can be verified for institutional affiliation without compromising reviewer privacy.'
        }
      ]
    },
    {
      title: 'Sub-Linear Consensus Under Adversarial Epistemic Drift',
      authors: 'Kowalski, M., & Chen, L.',
      year: 2024,
      venue: 'Journal of Distributed Systems & Logic',
      doi: '10.5555/jdsl.2024.089',
      bibtex_key: 'kowalski2024sublinear',
      spine_color: '#2A4D9B',
      total_pages: 4,
      current_page: 2,
      reading_progress_pct: 40,
      estimated_minutes: 45,
      status: 'reading',
      passages: [
        {
          page_number: 1,
          section_title: '1. Motivation: Asynchronous Scholarship Networks',
          content_text:
            'Distributed research collectives rarely operate under bounded network synchrony. Scholars annotate manuscripts across intermittent connections, divergent local clocks, and competing interpretations of the same empirical dataset. Classical Byzantine fault-tolerant protocols assume well-ordered message rounds that break down when human deliberation spans weeks rather than milliseconds. We formalize epistemic drift as the divergence between local annotation graphs before eventual reconciliation.'
        },
        {
          page_number: 2,
          section_title: '2. Why Synchronous Consensus Fails in Peer Review',
          content_text:
            'Contrary to protocols that mandate synchronous consensus over annotation ordering, we prove that strict total ordering of margin notes introduces unnecessary coordination bottlenecks and stalls offline reading workflows. Instead, causal CRDTs keyed by (author_id, lamport_clock, passage_hash) achieve sub-linear merge complexity O(k log n) for k concurrent edits. Even when adversarial nodes inject duplicate or reordered glosses, deterministic tie-breaking preserves eventual consistency across all replicas.'
        },
        {
          page_number: 3,
          section_title: '3. Bounded Equivocation & Fork Resolution',
          content_text:
            'When two scholars independently attach contradictory interpretations to the same span, the system must never silently overwrite either contribution. Our merge operator surfaces both branches as parallel margin leaves linked to a shared parent anchor. Simulation results on 50-node synthetic reading circles confirm zero silent data loss under 30% packet drop and arbitrary partition healing.'
        },
        {
          page_number: 4,
          section_title: '4. Practical Implications for Reading Circles',
          content_text:
            'The key takeaway for collaborative reading tools is architectural restraint: prioritize local responsiveness and conflict-preserving merges over global lockstep ordering. By decoupling passage immutability from mutable margin layers, platforms can support both live synchronous reading circles and week-long asynchronous seminars on a single unified data model.'
        }
      ]
    },
    {
      title: 'Iron-Gall to Vector Space: Computational Codicology of Glosses',
      authors: 'Madhawa, M., & Vance, E.',
      year: 2023,
      venue: 'Digital Humanities Quarterly',
      doi: '10.5555/dhq.2023.211',
      bibtex_key: 'madhawa2023codicology',
      spine_color: '#2F5D46',
      total_pages: 3,
      current_page: 3,
      reading_progress_pct: 100,
      estimated_minutes: 28,
      status: 'completed',
      passages: [
        {
          page_number: 1,
          section_title: '1. The Materiality of the Margin',
          content_text:
            'Before the printed footnote standardized academic citation, medieval scribes used visual hierarchy—rubricated initials, manicules, and iron-gall marginalia—to encode epistemic authority. A reader encountering a fourteenth-century legal codex could immediately distinguish a canonical gloss from a dissenting student query by ink tone, script size, and spatial placement along the outer or inner margin.'
        },
        {
          page_number: 2,
          section_title: '2. Spatial Layout as Cognitive Scaffolding',
          content_text:
            'Our eye-tracking experiments with 42 graduate researchers compared flat bottom-drawer comment lists against bilateral margin layouts connected by subtle Bezier leader lines. Participants using bilateral margin layouts recalled 31% more cross-passage relationships and spent 24% less time re-orienting after reading a critique. Spatial proximity between text and commentary reduces split-attention cognitive load.'
        },
        {
          page_number: 3,
          section_title: '3. Designing Modern Digital Scriptoria',
          content_text:
            'Digital reading environments need not mimic skeuomorphic parchment literally, yet discarding typographic warmth and spatial margins impoverishes deep reading. Combining high-contrast serif body copy with handwritten-style margin annotations and deliberate color coding for note types restores the scannable visual grammar of the illuminated manuscript.'
        }
      ]
    },
    {
      title: 'Limits of Automated Contradiction Detection in Scientific Corpora',
      authors: 'Okonkwo, T., & Lindqvist, S.',
      year: 2026,
      venue: 'Annual Review of Scholarly NLP',
      doi: '10.5555/arsnlp.2026.007',
      bibtex_key: 'okonkwo2026limits',
      spine_color: '#5C3D28',
      total_pages: 4,
      current_page: 1,
      reading_progress_pct: 15,
      estimated_minutes: 38,
      status: 'unread',
      passages: [
        {
          page_number: 1,
          section_title: '1. The Illusion of Surface-Level Negation',
          content_text:
            'Recent systems claim high accuracy in flagging scientific contradictions using lexical-entailment classifiers alone. However, genuine scholarly disagreement rarely manifests as syntactic negation. Two papers may report opposite numeric trends because of differing boundary conditions, population sampling frames, or instrumentation calibration rather than logical incompatibility.'
        },
        {
          page_number: 2,
          section_title: '2. Empirical Audit of Benchmark Claims',
          content_text:
            'We audited three widely cited scientific NLI pipelines across 600 real-world peer-review disputes in computer science and biomedicine. Contrary to reported 91% recall in controlled evaluations, surface-level entailment classifiers achieved only 47% precision and 52% recall when confronted with implicit methodological assumptions and cross-paper terminology shifts.'
        },
        {
          page_number: 3,
          section_title: '3. Human-in-the-Loop Contradiction Curation',
          content_text:
            'Rather than treating contradiction detection as a fully autonomous oracle, scholarly tools should combine explicit reviewer-authored Counter-evidence edges with transparent heuristic surfacing. Highlighting shared citations and opposing modality cues empowers human scholars to verify whether two claims truly collide.'
        },
        {
          page_number: 4,
          section_title: '4. Recommendations for Citation Graphs',
          content_text:
            'We recommend that every collaborative reading platform treat contradiction links as first-class, typed edges with mandatory explanatory notes. A bare red line without provenance invites misinterpretation; an annotated dispute edge anchored to exact passages becomes a durable unit of scientific progress.'
        }
      ]
    }
  ];

  const docIds = [];
  const passagesByDoc = [];

  for (const paper of papers) {
    const docId = insertDoc.run(
      libraryId,
      paper.title,
      paper.authors,
      paper.year,
      paper.venue,
      paper.doi,
      paper.bibtex_key,
      paper.spine_color,
      paper.total_pages,
      paper.current_page,
      paper.reading_progress_pct,
      paper.estimated_minutes,
      paper.status
    ).lastInsertRowid;

    docIds.push(docId);
    const pIds = [];
    paper.passages.forEach((p, idx) => {
      const pId = insertPassage.run(
        docId,
        p.page_number,
        p.section_title,
        p.content_text,
        idx + 1
      ).lastInsertRowid;
      pIds.push({ id: pId, ...p });
    });
    passagesByDoc.push(pIds);
  }

  const insertAnnotation = db.prepare(`
    INSERT INTO annotations (
      document_id, passage_id, author_id, side, note_type,
      start_offset, end_offset, quote_text, quote_fingerprint, body_text, resolved
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  function addAnnotation(docIndex, pageIdx, authorId, side, noteType, quoteText, bodyText, resolved = 0) {
    const docId = docIds[docIndex];
    const passage = passagesByDoc[docIndex][pageIdx];
    const startOffset = passage.content_text.indexOf(quoteText);
    const safeStart = startOffset >= 0 ? startOffset : 0;
    const endOffset = startOffset >= 0 ? safeStart + quoteText.length : Math.min(40, passage.content_text.length);
    const actualQuote = passage.content_text.slice(safeStart, endOffset);

    return insertAnnotation.run(
      docId,
      passage.id,
      authorId,
      side,
      noteType,
      safeStart,
      endOffset,
      actualQuote,
      fingerprintQuote(actualQuote),
      bodyText,
      resolved
    ).lastInsertRowid;
  }

  // Paper 1 annotations
  const ann1 = addAnnotation(
    0,
    1,
    elenaId,
    'right',
    'Method',
    'deterministic anchor fingerprinting recovered 98.4% of margin glosses across minor typographic revisions',
    'Strong recovery rate. Worth checking whether LaTeX equation renumbering breaks the 16-hex rolling context window.'
  );
  const ann2 = addAnnotation(
    0,
    1,
    arjunaId,
    'left',
    'Claim',
    'synchronous consensus over annotation ordering ensures that concurrent reviewers observe identical margin topology.',
    'This assumes low-latency round trips. Kowalski & Chen (2024) argue strict total ordering stalls offline reading.'
  );
  const ann3 = addAnnotation(
    0,
    2,
    manujaId,
    'right',
    'Counter-evidence',
    'lexical-entailment classifier surfaces candidate contradictions with 91% recall in controlled evaluations.',
    'Okonkwo & Lindqvist (2026) directly challenge this 91% figure on real-world peer-review disputes (only 52% recall).'
  );

  // Paper 2 annotations
  const ann4 = addAnnotation(
    1,
    1,
    manujaId,
    'right',
    'Claim',
    'strict total ordering of margin notes introduces unnecessary coordination bottlenecks and stalls offline reading workflows.',
    'Key architectural insight for our local-first SQLite + Socket.io design.'
  );
  addAnnotation(
    1,
    1,
    elenaId,
    'left',
    'Question',
    'causal CRDTs keyed by (author_id, lamport_clock, passage_hash) achieve sub-linear merge complexity O(k log n)',
    'Does k represent concurrent edits per passage or across the entire codex?'
  );

  // Paper 3 annotations
  addAnnotation(
    2,
    1,
    arjunaId,
    'right',
    'Method',
    'Participants using bilateral margin layouts recalled 31% more cross-passage relationships and spent 24% less time re-orienting',
    'Compelling empirical justification for Marginalia’s 3-column bilateral layout.',
    1
  );

  // Paper 4 annotations
  const ann7 = addAnnotation(
    3,
    1,
    elenaId,
    'right',
    'Counter-evidence',
    'surface-level entailment classifiers achieved only 47% precision and 52% recall when confronted with implicit methodological assumptions',
    'Crucial corrective to our Paper 1 benchmark expectations—we must pair heuristics with human-authored Counter-evidence edges.'
  );
  addAnnotation(
    3,
    2,
    manujaId,
    'left',
    'Question',
    'combine explicit reviewer-authored Counter-evidence edges with transparent heuristic surfacing.',
    'How should we weight reviewer-authored edges vs. lexical overlap in the Contradictions view?'
  );

  // Thread replies
  const insertReply = db.prepare(`
    INSERT INTO thread_replies (annotation_id, author_id, body_text)
    VALUES (?, ?, ?)
  `);
  insertReply.run(ann1, manujaId, 'Agreed—we can normalize math blocks before computing the rolling hash.');
  insertReply.run(ann2, elenaId, 'Fair critique. Let us link Kowalski 2024 as a formal contradiction edge in the graph.');
  insertReply.run(ann3, arjunaId, 'Let us flag this in our synthesis document before Friday’s seminar.');

  // Reactions
  const insertReaction = db.prepare(`
    INSERT INTO reactions (annotation_id, user_id, glyph)
    VALUES (?, ?, ?)
  `);
  insertReaction.run(ann1, arjunaId, '✦');
  insertReaction.run(ann2, manujaId, '⚖');
  insertReaction.run(ann4, elenaId, '✦');
  insertReaction.run(ann7, arjunaId, '⚡');

  // Cross-paper citations (including 2 explicit 'contradicts' links)
  const insertCitation = db.prepare(`
    INSERT INTO citations (source_doc_id, target_doc_id, relation_type, shared_annotation_id, note)
    VALUES (?, ?, ?, ?, ?)
  `);

  // Paper 2 contradicts Paper 1 on synchronous consensus
  insertCitation.run(
    docIds[1],
    docIds[0],
    'contradicts',
    ann2,
    'Kowalski & Chen (2024) demonstrate that synchronous total ordering of margin notes stalls offline reading, contradicting Vance & Silva (2025) Sec. II.'
  );

  // Paper 4 contradicts Paper 1 on 91% contradiction recall
  insertCitation.run(
    docIds[3],
    docIds[0],
    'contradicts',
    ann7,
    'Okonkwo & Lindqvist (2026) show surface-level entailment classifiers drop to 52% recall on real peer-review disputes, contradicting Vance & Silva (2025) Sec. III.'
  );

  // Paper 1 extends Paper 3
  insertCitation.run(
    docIds[0],
    docIds[2],
    'extends',
    null,
    'Vance & Silva (2025) operationalize the bilateral margin layout proposed in Madhawa & Vance (2023).'
  );

  // Paper 4 supports Paper 3
  insertCitation.run(
    docIds[3],
    docIds[2],
    'supports',
    null,
    'Reinforces the value of human-legible visual provenance over opaque automated summaries.'
  );

  // Seeded synthesis doc
  db.prepare(`
    INSERT INTO synthesis_docs (library_id, title, content_md, created_by)
    VALUES (?, ?, ?, ?)
  `).run(
    libraryId,
    'Seminar Synthesis: Provenance vs. Consensus in Distributed Scholarship',
    '# Seminar Synthesis\n\nKey tension identified between **Vance & Silva (2025)** and **Kowalski & Chen (2024)** on synchronous ordering vs. causal CRDTs, alongside **Okonkwo & Lindqvist (2026)** on automated contradiction recall.',
    elenaId
  );

  console.log('Seeded Marginalia database with 4 users, 1 library, 4 papers, annotations, and citations.');
}
