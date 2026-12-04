import 'server-only';
import type { WorkspaceRole } from '@appora/contracts';
import { createId } from '@appora/design-document';
import { users, workspaceMembers, workspaces } from '@appora/database';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { db } from '../db';
import { AuthorizationError, ConflictError } from '../errors';

export type SessionUser = {
  id: string;
  email: string;
  name: string;
};

export type WorkspaceSummary = {
  id: string;
  name: string;
  role: WorkspaceRole;
};

export async function findUserByEmail(email: string): Promise<SessionUser | null> {
  const database = await db();
  const rows = await database.select().from(users).where(eq(users.email, email)).limit(1);
  const row = rows[0];
  return row ? { id: row.id, email: row.email, name: row.name } : null;
}

export async function findUserWithPassword(
  email: string,
): Promise<(SessionUser & { passwordHash: string }) | null> {
  const database = await db();
  const rows = await database.select().from(users).where(eq(users.email, email)).limit(1);
  const row = rows[0];
  return row
    ? { id: row.id, email: row.email, name: row.name, passwordHash: row.passwordHash }
    : null;
}

export async function findUserById(id: string): Promise<SessionUser | null> {
  const database = await db();
  const rows = await database.select().from(users).where(eq(users.id, id)).limit(1);
  const row = rows[0];
  return row ? { id: row.id, email: row.email, name: row.name } : null;
}

export async function createUserWithWorkspace(input: {
  name: string;
  email: string;
  password: string;
}): Promise<{ user: SessionUser; workspace: WorkspaceSummary }> {
  const database = await db();
  const existing = await findUserByEmail(input.email);
  if (existing) {
    throw new ConflictError('An account with this email already exists.');
  }

  const userId = createId('usr');
  const workspaceId = createId('ws');
  const passwordHash = await bcrypt.hash(input.password, 12);
  const firstName = input.name.trim().split(/\s+/)[0] ?? input.name;
  const workspaceName = `${firstName}'s workspace`.slice(0, 80);

  try {
    await database.transaction(async (tx) => {
      await tx.insert(users).values({
        id: userId,
        email: input.email,
        name: input.name,
        passwordHash,
      });
      await tx.insert(workspaces).values({
        id: workspaceId,
        name: workspaceName,
        ownerId: userId,
      });
      await tx.insert(workspaceMembers).values({
        workspaceId,
        userId,
        role: 'owner',
      });
    });
  } catch (error) {
    if (String(error).includes('users_email_unique') || String(error).includes('duplicate key')) {
      throw new ConflictError('An account with this email already exists.');
    }
    throw error;
  }

  return {
    user: { id: userId, email: input.email, name: input.name },
    workspace: { id: workspaceId, name: workspaceName, role: 'owner' },
  };
}

export async function listWorkspacesForUser(userId: string): Promise<WorkspaceSummary[]> {
  const database = await db();
  const rows = await database
    .select({
      id: workspaces.id,
      name: workspaces.name,
      role: workspaceMembers.role,
    })
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
    .where(eq(workspaceMembers.userId, userId))
    .orderBy(workspaces.createdAt);
  return rows.map((row) => ({ id: row.id, name: row.name, role: row.role }));
}

export async function requireWorkspaceMembership(
  userId: string,
  workspaceId: string,
  roles: WorkspaceRole[] = ['owner', 'admin', 'editor', 'viewer'],
): Promise<WorkspaceSummary> {
  const database = await db();
  const rows = await database
    .select({ id: workspaces.id, name: workspaces.name, role: workspaceMembers.role })
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
    .where(eq(workspaceMembers.userId, userId))
    .limit(100);
  const membership = rows.find((row) => row.id === workspaceId);
  if (!membership || !roles.includes(membership.role)) {
    throw new AuthorizationError('Workspace not found or you do not have access.');
  }
  return membership;
}
