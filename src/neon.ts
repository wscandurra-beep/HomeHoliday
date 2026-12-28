import { createClient } from '@neon/neon-js';

const databaseUrl=import.meta.env.VITE_NEON_DATABASE_URL?.trim();
export const neonConfigured=Boolean(databaseUrl);
export const neon=neonConfigured ? createClient(databaseUrl!) : null;
export type CloudUser={id:string;email:string};

export type CloudAnnotationRow={
  id?:string;
  user_id:string;
  workspace_id:string;
  listing_key:string;
  flag:string;
  note:string;
  updated_at:string;
};

export type Workspace={
  id:string;
  name:string;
  owner_id:string;
  created_at:string;
};

export type WorkspaceMember={
  workspace_id:string;
  user_id:string;
  email:string;
  role:'owner'|'member';
  joined_at:string;
};
