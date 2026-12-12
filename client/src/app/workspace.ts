import { createContext, useContext } from 'react';
import type { Command, Notice, Session, Workspace } from '@/data/types';

export type WorkspaceContext = {
  user: Session;
  work: Workspace;
  notices: Notice[];
  pending: boolean;
  run: (command: Command, success?: string) => Promise<boolean>;
};

export const WorkspaceState = createContext<WorkspaceContext | undefined>(undefined);

export function useWorkspace() {
  const context = useContext(WorkspaceState);
  if (!context) throw new Error('Workspace data is unavailable.');
  return context;
}
