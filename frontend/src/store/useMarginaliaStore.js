import { create } from 'zustand';
import { apiRequest, getAuthToken, setAuthToken } from '../api/client.js';

function loadBoolPref(key, fallback) {
  try {
    const val = localStorage.getItem(key);
    return val === null ? fallback : val === 'true';
  } catch {
    return fallback;
  }
}

function loadStrPref(key, fallback) {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

const systemReducedMotion =
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export const useMarginaliaStore = create((set, get) => ({
  user: null,
  activeTab: 'scriptorium',
  documents: [],
  readingDebt: null,
  statusFilter: 'all',
  loadingDocs: false,
  loadingReader: false,
  error: null,
  isIngestOpen: false,

  selectedDoc: null,
  selectedPassages: [],
  selectedAnnotations: [],
  activeAnnotationId: null,

  // Phase 4: Scholarly Accessibility & Layout Controls
  dyslexiaMode: loadBoolPref('marginalia_dyslexia', false),
  reducedMotion: loadBoolPref('marginalia_reduced_motion', systemReducedMotion),
  marginWidth: loadStrPref('marginalia_margin_width', 'balanced'),

  setDyslexiaMode: (val) => {
    localStorage.setItem('marginalia_dyslexia', String(val));
    set({ dyslexiaMode: val });
  },
  setReducedMotion: (val) => {
    localStorage.setItem('marginalia_reduced_motion', String(val));
    set({ reducedMotion: val });
  },
  setMarginWidth: (val) => {
    localStorage.setItem('marginalia_margin_width', val);
    set({ marginWidth: val });
  },

  applyRemoteAnnotationCreated: (ann) => {
    set((state) => {
      if (state.selectedDoc?.id !== ann.document_id) return state;
      if (state.selectedAnnotations.some((a) => a.id === ann.id)) return state;
      return { selectedAnnotations: [...state.selectedAnnotations, ann] };
    });
  },
  applyRemoteAnnotationUpdated: (ann) => {
    set((state) => {
      if (state.selectedDoc?.id !== ann.document_id) return state;
      return {
        selectedAnnotations: state.selectedAnnotations.map((a) => (a.id === ann.id ? ann : a))
      };
    });
  },
  applyRemoteAnnotationDeleted: (id) => {
    set((state) => ({
      selectedAnnotations: state.selectedAnnotations.filter((a) => a.id !== id),
      activeAnnotationId: state.activeAnnotationId === id ? null : state.activeAnnotationId
    }));
  },

  setActiveTab: (tab) => set({ activeTab: tab }),
  setStatusFilter: (filter) => set({ statusFilter: filter }),
  setIngestOpen: (open) => set({ isIngestOpen: open }),
  setActiveAnnotationId: (id) => set({ activeAnnotationId: id }),
  clearError: () => set({ error: null }),

  initApp: async () => {
    try {
      if (getAuthToken()) {
        try {
          const me = await apiRequest('/auth/me');
          set({ user: me.user });
        } catch {
          setAuthToken(null);
        }
      }
      if (!get().user) {
        const res = await apiRequest('/auth/demo-switch', {
          method: 'POST',
          body: JSON.stringify({ role: 'owner' })
        });
        setAuthToken(res.token);
        set({ user: res.user });
      }
      await get().fetchDocuments();
    } catch (err) {
      set({ error: err.message });
    }
  },

  switchDemoRole: async (role) => {
    try {
      const res = await apiRequest('/auth/demo-switch', {
        method: 'POST',
        body: JSON.stringify({ role })
      });
      setAuthToken(res.token);
      set({ user: res.user, error: null });
    } catch (err) {
      set({ error: err.message });
    }
  },

  fetchDocuments: async () => {
    set({ loadingDocs: true });
    try {
      const data = await apiRequest('/documents');
      set({
        documents: data.documents,
        readingDebt: data.reading_debt,
        loadingDocs: false
      });
    } catch (err) {
      set({ error: err.message, loadingDocs: false });
    }
  },

  openDocument: async (docId, targetPage = null) => {
    set({ loadingReader: true, activeTab: 'reader' });
    try {
      const data = await apiRequest(`/documents/${docId}`);
      const doc = targetPage
        ? { ...data.document, current_page: Number(targetPage) }
        : data.document;
      set({
        selectedDoc: doc,
        selectedPassages: data.passages,
        selectedAnnotations: data.annotations,
        loadingReader: false
      });
    } catch (err) {
      set({ error: err.message, loadingReader: false });
    }
  },

  updateDocumentProgress: async (docId, payload) => {
    try {
      const data = await apiRequest(`/documents/${docId}/progress`, {
        method: 'PATCH',
        body: JSON.stringify(payload)
      });
      set((state) => ({
        selectedDoc:
          state.selectedDoc?.id === docId ? { ...state.selectedDoc, ...data.document } : state.selectedDoc,
        documents: state.documents.map((d) => (d.id === docId ? { ...d, ...data.document } : d)),
        readingDebt: data.reading_debt
      }));
    } catch (err) {
      set({ error: err.message });
    }
  },

  ingestDocument: async (payload) => {
    const data = await apiRequest('/documents', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    await get().fetchDocuments();
    return data.document;
  },

  createAnnotation: async (payload) => {
    const data = await apiRequest('/annotations', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    set((state) => ({
      selectedAnnotations: [...state.selectedAnnotations, data.annotation],
      activeAnnotationId: data.annotation.id
    }));
    await get().fetchDocuments();
    return data.annotation;
  },

  updateAnnotation: async (id, payload) => {
    const data = await apiRequest(`/annotations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
    set((state) => ({
      selectedAnnotations: state.selectedAnnotations.map((a) => (a.id === id ? data.annotation : a))
    }));
    return data.annotation;
  },

  toggleResolveAnnotation: async (id) => {
    const data = await apiRequest(`/annotations/${id}/resolve`, {
      method: 'PATCH'
    });
    set((state) => ({
      selectedAnnotations: state.selectedAnnotations.map((a) => (a.id === id ? data.annotation : a))
    }));
    return data.annotation;
  },

  deleteAnnotation: async (id) => {
    await apiRequest(`/annotations/${id}`, {
      method: 'DELETE'
    });
    set((state) => ({
      selectedAnnotations: state.selectedAnnotations.filter((a) => a.id !== id),
      activeAnnotationId: state.activeAnnotationId === id ? null : state.activeAnnotationId
    }));
    await get().fetchDocuments();
  },

  addReply: async (annotationId, bodyText) => {
    const data = await apiRequest(`/annotations/${annotationId}/replies`, {
      method: 'POST',
      body: JSON.stringify({ body_text: bodyText })
    });
    set((state) => ({
      selectedAnnotations: state.selectedAnnotations.map((a) =>
        a.id === annotationId ? data.annotation : a
      )
    }));
    return data.annotation;
  },

  toggleReaction: async (annotationId, glyph) => {
    const data = await apiRequest(`/annotations/${annotationId}/reactions`, {
      method: 'POST',
      body: JSON.stringify({ glyph })
    });
    set((state) => ({
      selectedAnnotations: state.selectedAnnotations.map((a) =>
        a.id === annotationId ? data.annotation : a
      )
    }));
    return data.annotation;
  }
}));
