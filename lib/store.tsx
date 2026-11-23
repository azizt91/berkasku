"use client";

// BerkasKu — lapisan penyimpanan localStorage.
// Semua data (dokumen, anggota keluarga, pengaturan) tersimpan di
// browser pengguna saja (kunci "berkasku:*"). Mulai KOSONG, tanpa
// data contoh. Saat migrasi ke Supabase, ganti hook ini dengan
// pemanggilan tabel Supabase (lihat lib/supabase.ts) — komponen
// lain tidak perlu berubah karena memakai konteks yang sama.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  DEFAULT_SETTINGS,
  type BerkasDocument,
  type Member,
  type Settings,
} from "./types";
import { nowIso, uid } from "./utils";

const DOCS_KEY = "berkasku:documents";
const MEMBERS_KEY = "berkasku:members";
const SETTINGS_KEY = "berkasku:settings";

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // localStorage penuh (misal foto terlalu besar) — biarkan state
    // di memori tetap jalan; pengguna bisa hapus foto lama.
  }
}

interface Store {
  ready: boolean;
  documents: BerkasDocument[];
  members: Member[];
  settings: Settings;
  addDocument: (doc: Omit<BerkasDocument, "id" | "createdAt" | "updatedAt">) => BerkasDocument;
  updateDocument: (id: string, patch: Partial<BerkasDocument>) => void;
  deleteDocument: (id: string) => void;
  addMember: (name: string, relation?: string) => Member;
  deleteMember: (id: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  exportData: () => string;
  importData: (json: string) => boolean;
  clearAll: () => void;
  storageBytes: number;
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [documents, setDocuments] = useState<BerkasDocument[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);

  useEffect(() => {
    setDocuments(readJson<BerkasDocument[]>(DOCS_KEY, []));
    setMembers(readJson<Member[]>(MEMBERS_KEY, []));
    setSettings(readJson<Settings>(SETTINGS_KEY, DEFAULT_SETTINGS));
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) writeJson(DOCS_KEY, documents);
  }, [documents, ready]);
  useEffect(() => {
    if (ready) writeJson(MEMBERS_KEY, members);
  }, [members, ready]);
  useEffect(() => {
    if (ready) writeJson(SETTINGS_KEY, settings);
  }, [settings, ready]);

  const addDocument: Store["addDocument"] = useCallback((doc) => {
    const full: BerkasDocument = {
      ...doc,
      id: uid(),
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    setDocuments((prev) => [full, ...prev]);
    return full;
  }, []);

  const updateDocument: Store["updateDocument"] = useCallback((id, patch) => {
    setDocuments((prev) =>
      prev.map((d) => (d.id === id ? { ...d, ...patch, updatedAt: nowIso() } : d)),
    );
  }, []);

  const deleteDocument: Store["deleteDocument"] = useCallback((id) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id));
  }, []);

  const addMember: Store["addMember"] = useCallback((name, relation) => {
    const m: Member = { id: uid(), name: name.trim(), relation: relation?.trim() || undefined };
    setMembers((prev) => [...prev, m]);
    return m;
  }, []);

  const deleteMember: Store["deleteMember"] = useCallback((id) => {
    setMembers((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const updateSettings: Store["updateSettings"] = useCallback((patch) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const exportData: Store["exportData"] = useCallback(() => {
    return JSON.stringify(
      { app: "BerkasKu", version: 1, exportedAt: nowIso(), documents, members, settings },
      null,
      2,
    );
  }, [documents, members, settings]);

  const importData: Store["importData"] = useCallback((json) => {
    try {
      const data = JSON.parse(json) as {
        documents?: BerkasDocument[];
        members?: Member[];
        settings?: Settings;
      };
      if (!Array.isArray(data.documents) || !Array.isArray(data.members)) return false;
      setDocuments(data.documents);
      setMembers(data.members);
      if (data.settings) setSettings({ ...DEFAULT_SETTINGS, ...data.settings });
      return true;
    } catch {
      return false;
    }
  }, []);

  const clearAll: Store["clearAll"] = useCallback(() => {
    setDocuments([]);
    setMembers([]);
    setSettings(DEFAULT_SETTINGS);
    try {
      window.localStorage.removeItem(DOCS_KEY);
      window.localStorage.removeItem(MEMBERS_KEY);
      window.localStorage.removeItem(SETTINGS_KEY);
    } catch {
      /* abaikan */
    }
  }, []);

  const storageBytes = useMemo(() => {
    if (typeof window === "undefined") return 0;
    let total = 0;
    for (const k of [DOCS_KEY, MEMBERS_KEY, SETTINGS_KEY]) {
      total += (window.localStorage.getItem(k) || "").length * 2;
    }
    return total;
  }, [documents, members, settings]);

  const value: Store = {
    ready,
    documents,
    members,
    settings,
    addDocument,
    updateDocument,
    deleteDocument,
    addMember,
    deleteMember,
    updateSettings,
    exportData,
    importData,
    clearAll,
    storageBytes,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore harus dipakai di dalam <StoreProvider>");
  return ctx;
}

export function memberName(members: Member[], ownerId: string): string {
  return members.find((m) => m.id === ownerId)?.name ?? "—";
}
