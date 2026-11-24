"use client";

// BerkasKu — lapisan penyimpanan Supabase (multi-tenant).
// Semua data (dokumen, anggota keluarga, pengaturan) tersimpan di
// tabel Supabase proyek BerkasKu dan dipisah per akun lewat user_id
// + Row Level Security (lihat supabase/schema.sql). Foto dokumen
// diunggah ke Storage bucket "berkas" (private), path
// <user_id>/<document_id>/depan.jpg atau belakang.jpg; yang disimpan
// di tabel hanya path-nya, dan untuk ditampilkan dibuatkan signed URL
// sementara (7 hari).
//
// Dokumen lama yang fotonya masih berupa data URL (dari masa
// localStorage, misal hasil impor backup JSON lama) tetap tampil:
// data URL diunggah ke Storage saat dokumen disimpan, dan URL http
// yang sudah ada dipakai langsung sebagai alamat tampil.
// Komponen lain tidak perlu berubah karena memakai konteks yang sama.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  DEFAULT_SETTINGS,
  type BerkasDocument,
  type Member,
  type Settings,
} from "./types";
import { nowIso } from "./utils";
import { getSupabase, SUPABASE_CONFIGURED } from "./supabase";
import type { User } from "@supabase/supabase-js";

const BUCKET = "berkas";
const SIGNED_URL_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 hari

// ---------- baris tabel Supabase ----------

interface MemberRow {
  id: string;
  user_id: string;
  name: string;
  relation: string | null;
  created_at: string;
  updated_at: string;
}

interface DocumentRow {
  id: string;
  user_id: string;
  type: string;
  custom_name: string | null;
  number: string | null;
  owner_id: string | null;
  category: string;
  issued_at: string | null;
  expires_at: string | null;
  lifetime: boolean;
  location: string | null;
  notes: string | null;
  photo_front_url: string | null;
  photo_back_url: string | null;
  created_at: string;
  updated_at: string;
}

interface SettingsRow {
  user_id: string;
  auto_reminder: boolean;
  reminder_time: string;
  reminder_days: number[];
  updated_at: string;
}

// ---------- util foto ----------

/** Ubah data URL menjadi Blob untuk diunggah ke Storage. */
async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

/** Buat signed URL sementara untuk satu path Storage (atau "" bila gagal). */
async function signedUrlFor(path: string | null | undefined): Promise<string> {
  if (!path) return "";
  if (path.startsWith("http")) return path; // URL http yang sudah ada dipakai langsung
  const sb = getSupabase();
  if (!sb) return "";
  const { data, error } = await sb.storage
    .from(BUCKET)
    .createSignedUrl(path, SIGNED_URL_TTL_SECONDS);
  if (error || !data?.signedUrl) return "";
  return data.signedUrl;
}

/** Unggah satu berkas (gambar atau PDF dari data URL) ke Storage, kembalikan path-nya. */
async function uploadPhoto(
  userId: string,
  docId: string,
  side: "depan" | "belakang",
  dataUrl: string,
): Promise<string> {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase belum dikonfigurasi.");
  const blob = await dataUrlToBlob(dataUrl);
  const isPdf = dataUrl.startsWith("data:application/pdf") || blob.type === "application/pdf";
  const ext = isPdf ? "pdf" : "jpg";
  const contentType = isPdf ? "application/pdf" : blob.type || "image/jpeg";
  const path = `${userId}/${docId}/${side}.${ext}`;
  const { error } = await sb.storage
    .from(BUCKET)
    .upload(path, blob, { contentType, upsert: true });
  if (error) throw new Error(`Gagal mengunggah berkas ${side}: ${error.message}`);
  return path;
}

/** Terjemahkan pesan error Auth Supabase ke bahasa Indonesia. */
function translateAuthError(message: string): string {
  if (/invalid login credentials/i.test(message))
    return "Email atau password salah. Periksa lagi, lalu coba masuk.";
  if (/email not confirmed/i.test(message))
    return "Email belum dikonfirmasi. Cek kotak masuk Anda, lalu masuk.";
  if (/user already registered/i.test(message))
    return "Email ini sudah terdaftar. Silakan masuk dengan password Anda.";
  if (/password should be at least/i.test(message))
    return "Password minimal 6 karakter.";
  if (/unable to validate email address/i.test(message))
    return "Alamat email tidak valid.";
  return message;
}

// ---------- pemetaan baris <-> model aplikasi ----------

async function rowToDoc(
  row: DocumentRow,
): Promise<{ doc: BerkasDocument; paths: { front?: string; back?: string } }> {
  const frontPath =
    row.photo_front_url && !row.photo_front_url.startsWith("http")
      ? row.photo_front_url
      : undefined;
  const backPath =
    row.photo_back_url && !row.photo_back_url.startsWith("http")
      ? row.photo_back_url
      : undefined;
  const [frontUrl, backUrl] = await Promise.all([
    signedUrlFor(row.photo_front_url),
    signedUrlFor(row.photo_back_url),
  ]);
  return {
    doc: {
      id: row.id,
      type: row.type,
      customName: row.custom_name ?? "",
      number: row.number ?? "",
      ownerId: row.owner_id ?? "",
      category: row.category as BerkasDocument["category"],
      issuedAt: row.issued_at ?? "",
      expiresAt: row.expires_at ?? "",
      lifetime: row.lifetime,
      location: row.location ?? "",
      notes: row.notes ?? "",
      photoFront: frontUrl,
      photoBack: backUrl,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    },
    paths: { front: frontPath, back: backPath },
  };
}

function rowToMember(row: MemberRow): Member {
  return { id: row.id, name: row.name, relation: row.relation ?? undefined };
}

function rowToSettings(row: SettingsRow | null): Settings {
  if (!row) return DEFAULT_SETTINGS;
  return {
    autoReminder: row.auto_reminder,
    reminderTime: row.reminder_time,
    reminderDays: Array.isArray(row.reminder_days)
      ? row.reminder_days
      : DEFAULT_SETTINGS.reminderDays,
  };
}

// ---------- konteks store ----------

export interface AuthUser {
  id: string;
  email: string;
}

interface Store {
  ready: boolean;
  authReady: boolean;
  user: AuthUser | null;
  passwordRecoveryMode: boolean;
  clearPasswordRecoveryMode: () => void;
  documents: BerkasDocument[];
  members: Member[];
  settings: Settings;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (
    email: string,
    password: string,
    fullName?: string,
  ) => Promise<{ error?: string; needsConfirmation?: boolean }>;
  resetPasswordForEmail: (email: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  updatePassword: (newPassword: string) => Promise<{ error?: string }>;
  addDocument: (
    doc: Omit<BerkasDocument, "id" | "createdAt" | "updatedAt">,
  ) => Promise<BerkasDocument>;
  updateDocument: (id: string, patch: Partial<BerkasDocument>) => Promise<void>;
  deleteDocument: (id: string) => Promise<void>;
  addMember: (name: string, relation?: string) => Promise<Member>;
  updateMember: (id: string, name: string, relation?: string) => Promise<void>;
  deleteMember: (id: string) => Promise<void>;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  exportData: () => string;
  importData: (json: string) => Promise<boolean>;
  clearAll: () => Promise<void>;
  storageBytes: number;
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState(false);
  const [documents, setDocuments] = useState<BerkasDocument[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);

  const userRef = useRef<User | null>(null);
  const docsRef = useRef<BerkasDocument[]>([]);
  const photoPathsRef = useRef<Map<string, { front?: string; back?: string }>>(new Map());
  const lastLoadedUserRef = useRef<string | null>(null);

  useEffect(() => {
    docsRef.current = documents;
  }, [documents]);

  const resetLocal = useCallback(() => {
    setDocuments([]);
    setMembers([]);
    setSettings(DEFAULT_SETTINGS);
    photoPathsRef.current = new Map();
    lastLoadedUserRef.current = null;
  }, []);

  const loadAll = useCallback(async (userId: string, force = false) => {
    if (!force && lastLoadedUserRef.current === userId) return;
    lastLoadedUserRef.current = userId;
    const sb = getSupabase();
    if (!sb) {
      setReady(true);
      return;
    }
    try {
      const [membersRes, docsRes, settingsRes] = await Promise.all([
        sb.from("members").select("*").eq("user_id", userId).order("created_at", { ascending: true }),
        sb.from("documents").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
        sb.from("settings").select("*").eq("user_id", userId).maybeSingle(),
      ]);
      if (membersRes.error) throw new Error(membersRes.error.message);
      if (docsRes.error) throw new Error(docsRes.error.message);
      if (settingsRes.error) throw new Error(settingsRes.error.message);

      const memberRows = (membersRes.data ?? []) as MemberRow[];
      const docRows = (docsRes.data ?? []) as DocumentRow[];
      const mapped = await Promise.all(docRows.map((r) => rowToDoc(r)));
      const paths = new Map<string, { front?: string; back?: string }>();
      mapped.forEach(({ doc, paths: p }) => paths.set(doc.id, p));
      photoPathsRef.current = paths;

      setMembers(memberRows.map(rowToMember));
      setDocuments(mapped.map((m) => m.doc));
      setSettings(rowToSettings((settingsRes.data as SettingsRow | null) ?? null));
    } catch (e) {
      console.error("Gagal memuat data BerkasKu:", e);
    } finally {
      setReady(true);
    }
  }, []);

  // --- Auth: cek sesi saat mount, lalu ikuti perubahan sesi ---
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) {
      setAuthReady(true);
      setReady(true);
      return;
    }
    let mounted = true;
    sb.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const u = data.session?.user ?? null;
      userRef.current = u;
      setUser(u ? { id: u.id, email: u.email ?? "" } : null);
      setAuthReady(true);
      if (u) void loadAll(u.id);
      else setReady(true);
    });
    const {
      data: { subscription },
    } = sb.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === "PASSWORD_RECOVERY") {
        setPasswordRecoveryMode(true);
      }
      const u = session?.user ?? null;
      userRef.current = u;
      setUser(u ? { id: u.id, email: u.email ?? "" } : null);
      setAuthReady(true);
      if (u) void loadAll(u.id);
      else {
        resetLocal();
        setReady(true);
      }
    });
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadAll, resetLocal]);

  const signIn: Store["signIn"] = useCallback(async (email, password) => {
    const sb = getSupabase();
    if (!sb)
      return {
        error:
          "Supabase belum dikonfigurasi. Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY di .env.local.",
      };
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) return { error: translateAuthError(error.message) };
    return {};
  }, []);

  const signUp: Store["signUp"] = useCallback(async (email, password, fullName) => {
    const sb = getSupabase();
    if (!sb)
      return {
        error:
          "Supabase belum dikonfigurasi. Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY di .env.local.",
      };
    const cleanName = fullName?.trim();
    const { data, error } = await sb.auth.signUp({
      email,
      password,
      options: cleanName ? { data: { full_name: cleanName } } : undefined,
    });
    if (error) return { error: translateAuthError(error.message) };
    if (!data.session) return { needsConfirmation: true };
    if (cleanName && data.user) {
      try {
        await sb.from("members").insert({
          user_id: data.user.id,
          name: cleanName,
          relation: "Saya",
        });
        await loadAll(data.user.id, true);
      } catch {
        // Abaikan bila gagal membuat anggota pertama otomatis
      }
    }
    return {};
  }, [loadAll]);

  const resetPasswordForEmail: Store["resetPasswordForEmail"] = useCallback(async (email) => {
    const sb = getSupabase();
    if (!sb)
      return {
        error:
          "Supabase belum dikonfigurasi. Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY di .env.local.",
      };
    const redirectTo =
      typeof window !== "undefined" ? `${window.location.origin}/profil` : undefined;
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) return { error: translateAuthError(error.message) };
    return {};
  }, []);

  const clearPasswordRecoveryMode = useCallback(() => {
    setPasswordRecoveryMode(false);
  }, []);

  const signOut: Store["signOut"] = useCallback(async () => {
    const sb = getSupabase();
    if (sb) await sb.auth.signOut();
    resetLocal();
    setReady(true);
  }, [resetLocal]);

  const updatePassword: Store["updatePassword"] = useCallback(async (newPassword) => {
    const sb = getSupabase();
    if (!sb) return { error: "Supabase belum dikonfigurasi." };
    const { error } = await sb.auth.updateUser({ password: newPassword });
    if (error) return { error: translateAuthError(error.message) };
    return {};
  }, []);

  const requireUser = useCallback((): User => {
    const u = userRef.current;
    if (!u) throw new Error("Anda belum masuk. Silakan masuk dulu.");
    return u;
  }, []);

  const addDocument: Store["addDocument"] = useCallback(
    async (doc) => {
      const sb = getSupabase();
      const u = requireUser();
      if (!sb) throw new Error("Supabase belum dikonfigurasi.");
      const { data, error } = await sb
        .from("documents")
        .insert({
          user_id: u.id,
          type: doc.type,
          custom_name: doc.customName || null,
          number: doc.number || null,
          owner_id: doc.ownerId || null,
          category: doc.category,
          issued_at: doc.issuedAt || null,
          expires_at: doc.lifetime ? null : doc.expiresAt || null,
          lifetime: doc.lifetime,
          location: doc.location || null,
          notes: doc.notes || null,
        })
        .select("id, created_at, updated_at")
        .single();
      if (error || !data) throw new Error(error?.message ?? "Gagal menyimpan dokumen.");
      const id = (data as { id: string }).id;

      // Foto: data URL diunggah ke Storage, URL http yang sudah ada dipakai apa adanya.
      let frontPath: string | undefined;
      let backPath: string | undefined;
      let frontUrl = "";
      let backUrl = "";
      if (doc.photoFront?.startsWith("data:")) {
        frontPath = await uploadPhoto(u.id, id, "depan", doc.photoFront);
      } else if (doc.photoFront) {
        frontUrl = doc.photoFront;
      }
      if (doc.photoBack?.startsWith("data:")) {
        backPath = await uploadPhoto(u.id, id, "belakang", doc.photoBack);
      } else if (doc.photoBack) {
        backUrl = doc.photoBack;
      }
      if (frontPath || backPath || frontUrl || backUrl) {
        const { error: upErr } = await sb
          .from("documents")
          .update({
            photo_front_url: frontPath ?? (frontUrl || null),
            photo_back_url: backPath ?? (backUrl || null),
            updated_at: new Date().toISOString(),
          })
          .eq("id", id);
        if (upErr) throw new Error(upErr.message);
      }
      const displayFront = frontPath ? await signedUrlFor(frontPath) : frontUrl;
      const displayBack = backPath ? await signedUrlFor(backPath) : backUrl;
      photoPathsRef.current.set(id, { front: frontPath, back: backPath });
      const full: BerkasDocument = {
        ...doc,
        id,
        photoFront: displayFront,
        photoBack: displayBack,
        createdAt: (data as { created_at: string }).created_at,
        updatedAt: (data as { updated_at: string }).updated_at,
      };
      setDocuments((prev) => [full, ...prev]);
      return full;
    },
    [requireUser],
  );

  const updateDocument: Store["updateDocument"] = useCallback(
    async (id, patch) => {
      const sb = getSupabase();
      const u = requireUser();
      if (!sb) throw new Error("Supabase belum dikonfigurasi.");
      const current = docsRef.current.find((d) => d.id === id);
      const paths = photoPathsRef.current.get(id) ?? {};

      // Tentukan nilai foto baru: data URL = unggah baru, "" = hapus,
      // sama seperti sekarang = pertahankan path lama.
      let frontPath = paths.front;
      let backPath = paths.back;
      let frontUrl: string | undefined;
      let backUrl: string | undefined;
      if (patch.photoFront !== undefined) {
        if (patch.photoFront.startsWith("data:")) {
          frontPath = await uploadPhoto(u.id, id, "depan", patch.photoFront);
        } else if (patch.photoFront === "") {
          frontPath = undefined;
          frontUrl = "";
        } else if (current && patch.photoFront === current.photoFront) {
          frontUrl = current.photoFront;
        } else {
          frontUrl = patch.photoFront;
          frontPath = undefined;
        }
      }
      if (patch.photoBack !== undefined) {
        if (patch.photoBack.startsWith("data:")) {
          backPath = await uploadPhoto(u.id, id, "belakang", patch.photoBack);
        } else if (patch.photoBack === "") {
          backPath = undefined;
          backUrl = "";
        } else if (current && patch.photoBack === current.photoBack) {
          backUrl = current.photoBack;
        } else {
          backUrl = patch.photoBack;
          backPath = undefined;
        }
      }

      const rowPatch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (patch.type !== undefined) rowPatch.type = patch.type;
      if (patch.customName !== undefined) rowPatch.custom_name = patch.customName || null;
      if (patch.number !== undefined) rowPatch.number = patch.number || null;
      if (patch.ownerId !== undefined) rowPatch.owner_id = patch.ownerId || null;
      if (patch.category !== undefined) rowPatch.category = patch.category;
      if (patch.issuedAt !== undefined) rowPatch.issued_at = patch.issuedAt || null;
      if (patch.expiresAt !== undefined)
        rowPatch.expires_at = patch.lifetime ? null : patch.expiresAt || null;
      if (patch.lifetime !== undefined) {
        rowPatch.lifetime = patch.lifetime;
        if (patch.lifetime) rowPatch.expires_at = null;
      }
      if (patch.location !== undefined) rowPatch.location = patch.location || null;
      if (patch.notes !== undefined) rowPatch.notes = patch.notes || null;
      if (patch.photoFront !== undefined)
        rowPatch.photo_front_url = frontPath ?? (frontUrl || null);
      if (patch.photoBack !== undefined)
        rowPatch.photo_back_url = backPath ?? (backUrl || null);

      const { error } = await sb.from("documents").update(rowPatch).eq("id", id);
      if (error) throw new Error(error.message);

      // Hapus objek Storage lama bila foto diganti/dihapus.
      const oldPaths: string[] = [];
      if (patch.photoFront !== undefined && paths.front && paths.front !== frontPath)
        oldPaths.push(paths.front);
      if (patch.photoBack !== undefined && paths.back && paths.back !== backPath)
        oldPaths.push(paths.back);
      if (oldPaths.length > 0) {
        void sb.storage
          .from(BUCKET)
          .remove(oldPaths)
          .then(() => undefined);
      }
      photoPathsRef.current.set(id, { front: frontPath, back: backPath });

      const displayFront =
        patch.photoFront === undefined
          ? undefined
          : frontPath
            ? await signedUrlFor(frontPath)
            : (frontUrl ?? "");
      const displayBack =
        patch.photoBack === undefined
          ? undefined
          : backPath
            ? await signedUrlFor(backPath)
            : (backUrl ?? "");
      setDocuments((prev) =>
        prev.map((d) =>
          d.id === id
            ? {
                ...d,
                ...patch,
                photoFront: displayFront ?? d.photoFront,
                photoBack: displayBack ?? d.photoBack,
                updatedAt: nowIso(),
              }
            : d,
        ),
      );
    },
    [requireUser],
  );

  const deleteDocument: Store["deleteDocument"] = useCallback(async (id) => {
    const sb = getSupabase();
    if (!sb) return;
    try {
      const paths = photoPathsRef.current.get(id) ?? {};
      const toRemove = [paths.front, paths.back].filter(Boolean) as string[];
      const { error } = await sb.from("documents").delete().eq("id", id);
      if (error) throw new Error(error.message);
      if (toRemove.length > 0) {
        await sb.storage.from(BUCKET).remove(toRemove);
      }
      photoPathsRef.current.delete(id);
      setDocuments((prev) => prev.filter((d) => d.id !== id));
    } catch (e) {
      console.error("Gagal menghapus dokumen:", e);
    }
  }, []);

  const addMember: Store["addMember"] = useCallback(
    async (name, relation) => {
      const sb = getSupabase();
      const u = requireUser();
      if (!sb) throw new Error("Supabase belum dikonfigurasi.");
      const { data, error } = await sb
        .from("members")
        .insert({ user_id: u.id, name: name.trim(), relation: relation?.trim() || null })
        .select("id, name, relation")
        .single();
      if (error || !data) throw new Error(error?.message ?? "Gagal menambah anggota.");
      const m: Member = {
        id: (data as MemberRow).id,
        name: (data as MemberRow).name,
        relation: (data as MemberRow).relation ?? undefined,
      };
      setMembers((prev) => [...prev, m]);
      return m;
    },
    [requireUser],
  );

  const updateMember: Store["updateMember"] = useCallback(
    async (id, name, relation) => {
      const sb = getSupabase();
      requireUser();
      if (!sb) throw new Error("Supabase belum dikonfigurasi.");
      const cleanName = name.trim();
      const cleanRel = relation?.trim() || null;
      const { error } = await sb
        .from("members")
        .update({ name: cleanName, relation: cleanRel, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw new Error(error.message);
      setMembers((prev) =>
        prev.map((m) =>
          m.id === id ? { ...m, name: cleanName, relation: cleanRel ?? undefined } : m,
        ),
      );
    },
    [requireUser],
  );

  const deleteMember: Store["deleteMember"] = useCallback(async (id) => {
    const sb = getSupabase();
    if (!sb) return;
    try {
      const { error } = await sb.from("members").delete().eq("id", id);
      if (error) throw new Error(error.message);
      setMembers((prev) => prev.filter((m) => m.id !== id));
      // Dokumen yang pemiliknya dihapus jadi tanpa pemilik (DB: on delete set null).
      setDocuments((prev) => prev.map((d) => (d.ownerId === id ? { ...d, ownerId: "" } : d)));
    } catch (e) {
      console.error("Gagal menghapus anggota:", e);
    }
  }, []);

  const updateSettings: Store["updateSettings"] = useCallback(
    async (patch) => {
      const u = userRef.current;
      setSettings((prev) => ({ ...prev, ...patch }));
      const sb = getSupabase();
      if (!sb || !u) return;
      try {
        const next = { ...settings, ...patch };
        const { error } = await sb.from("settings").upsert(
          {
            user_id: u.id,
            auto_reminder: next.autoReminder,
            reminder_time: next.reminderTime,
            reminder_days: next.reminderDays,
          },
          { onConflict: "user_id" },
        );
        if (error) throw new Error(error.message);
      } catch (e) {
        console.error("Gagal menyimpan pengaturan:", e);
      }
    },
    [settings],
  );

  const exportData: Store["exportData"] = useCallback(() => {
    return JSON.stringify(
      { app: "BerkasKu", version: 1, exportedAt: nowIso(), documents, members, settings },
      null,
      2,
    );
  }, [documents, members, settings]);

  const importData: Store["importData"] = useCallback(
    async (json) => {
      const sb = getSupabase();
      const u = userRef.current;
      if (!sb || !u) return false;
      try {
        const data = JSON.parse(json) as {
          documents?: BerkasDocument[];
          members?: Member[];
          settings?: Settings;
        };
        if (!Array.isArray(data.documents) || !Array.isArray(data.members)) return false;

        // Anggota dulu, petakan id lama -> id baru.
        const memberMap = new Map<string, string>();
        for (const m of data.members) {
          const { data: inserted, error } = await sb
            .from("members")
            .insert({ user_id: u.id, name: m.name, relation: m.relation || null })
            .select("id")
            .single();
          if (error || !inserted) throw new Error(error?.message ?? "Gagal impor anggota.");
          memberMap.set(m.id, (inserted as { id: string }).id);
        }
        // Dokumen: foto data URL diunggah ke Storage, URL http dipakai apa adanya.
        for (const d of data.documents) {
          const { data: inserted, error } = await sb
            .from("documents")
            .insert({
              user_id: u.id,
              type: d.type,
              custom_name: d.customName || null,
              number: d.number || null,
              owner_id: memberMap.get(d.ownerId) ?? null,
              category: d.category,
              issued_at: d.issuedAt || null,
              expires_at: d.lifetime ? null : d.expiresAt || null,
              lifetime: d.lifetime,
              location: d.location || null,
              notes: d.notes || null,
            })
            .select("id")
            .single();
          if (error || !inserted) throw new Error(error?.message ?? "Gagal impor dokumen.");
          const id = (inserted as { id: string }).id;
          let frontPath: string | undefined;
          let backPath: string | undefined;
          let frontUrl = "";
          let backUrl = "";
          if (d.photoFront?.startsWith("data:")) {
            frontPath = await uploadPhoto(u.id, id, "depan", d.photoFront);
          } else if (d.photoFront) {
            frontUrl = d.photoFront;
          }
          if (d.photoBack?.startsWith("data:")) {
            backPath = await uploadPhoto(u.id, id, "belakang", d.photoBack);
          } else if (d.photoBack) {
            backUrl = d.photoBack;
          }
          if (frontPath || backPath || frontUrl || backUrl) {
            await sb
              .from("documents")
              .update({
                photo_front_url: frontPath ?? (frontUrl || null),
                photo_back_url: backPath ?? (backUrl || null),
              })
              .eq("id", id);
          }
        }
        if (data.settings) {
          const s = { ...DEFAULT_SETTINGS, ...data.settings };
          await sb.from("settings").upsert(
            {
              user_id: u.id,
              auto_reminder: s.autoReminder,
              reminder_time: s.reminderTime,
              reminder_days: s.reminderDays,
            },
            { onConflict: "user_id" },
          );
        }
        await loadAll(u.id, true);
        return true;
      } catch (e) {
        console.error("Gagal impor backup:", e);
        return false;
      }
    },
    [loadAll],
  );

  const clearAll: Store["clearAll"] = useCallback(async () => {
    const sb = getSupabase();
    const u = userRef.current;
    if (!sb || !u) {
      resetLocal();
      return;
    }
    try {
      const paths: string[] = [];
      photoPathsRef.current.forEach((p) => {
        if (p.front) paths.push(p.front);
        if (p.back) paths.push(p.back);
      });
      await sb.from("documents").delete().eq("user_id", u.id);
      await sb.from("members").delete().eq("user_id", u.id);
      await sb.from("settings").delete().eq("user_id", u.id);
      if (paths.length > 0) {
        await sb.storage.from(BUCKET).remove(paths);
      }
    } catch (e) {
      console.error("Gagal menghapus semua data:", e);
    } finally {
      resetLocal();
      setReady(true);
    }
  }, [resetLocal]);

  // Data tidak lagi tersimpan di localStorage, jadi 0.
  const storageBytes = 0;

  const value: Store = {
    ready,
    authReady,
    user,
    passwordRecoveryMode,
    clearPasswordRecoveryMode,
    documents,
    members,
    settings,
    signIn,
    signUp,
    resetPasswordForEmail,
    signOut,
    updatePassword,
    addDocument,
    updateDocument,
    deleteDocument,
    addMember,
    updateMember,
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
