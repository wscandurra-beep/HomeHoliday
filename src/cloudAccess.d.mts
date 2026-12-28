import type { Workspace } from './neon';
export function cloudError(error: unknown): string;
export function hasAuthenticatedSession(data: unknown): boolean;
export function preferredWorkspace(workspaces: Workspace[], stored: string | null): string;
export function fetchExistingWorkspaces(client: NonNullable<typeof import('./neon').neon>): Promise<Workspace[]>;
