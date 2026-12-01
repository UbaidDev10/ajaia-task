import { useCallback, useEffect, useRef, useState } from "react";
import type { DocumentRole } from "../lib/documents";
import {
  queueTitle,
  SyncEngine,
  type CollabSession,
  type Collaborator,
  type SaveStatus,
} from "../lib/sync-engine";

export function useDocumentSync({
  documentId,
  session,
  role,
  onRemoteTitle,
}: {
  documentId: string;
  session: CollabSession;
  role: DocumentRole;
  onRemoteTitle: (title: string) => void;
}) {
  const canWrite = role !== "viewer";
  const [status, setStatus] = useState<SaveStatus>({ state: "saved" });
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
  const engineRef = useRef<SyncEngine | null>(null);

  const onRemoteTitleRef = useRef(onRemoteTitle);
  useEffect(() => {
    onRemoteTitleRef.current = onRemoteTitle;
  });

  useEffect(() => {
    const engine = new SyncEngine({
      documentId,
      session,
      canWrite,
      role,
      onStatus: setStatus,
      onRemoteTitle: (title) => onRemoteTitleRef.current(title),
      onCollaborators: setCollaborators,
      onAccessChanged: () => window.location.reload(),
    });
    engineRef.current = engine;
    engine.start();
    return () => {
      engine.stop();
      engineRef.current = null;
    };
  }, [documentId, session, canWrite, role]);

  const hasUnsavedChanges = status.state !== "saved";
  useEffect(() => {
    if (!canWrite || !hasUnsavedChanges) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [canWrite, hasUnsavedChanges]);

  const saveTitle = useCallback(
    (title: string) => {
      if (canWrite) queueTitle(session, title);
    },
    [canWrite, session],
  );

  const flush = useCallback(
    () => engineRef.current?.flush() ?? Promise.resolve(true),
    [],
  );

  const retry = useCallback(() => engineRef.current?.retry(), []);

  return { status, collaborators, saveTitle, flush, retry };
}
