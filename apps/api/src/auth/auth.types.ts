import { UserRole } from "@prisma/client";

export interface AuthPrincipal {
  sub: string;
  email: string;
  role: UserRole;\n  name?: string;
}

export const ROLE_METADATA_KEY = "required_roles";
