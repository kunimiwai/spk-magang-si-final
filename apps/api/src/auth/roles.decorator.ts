import { SetMetadata } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import { ROLE_METADATA_KEY } from "./auth.types";

export const Roles = (...roles: UserRole[]) => SetMetadata(ROLE_METADATA_KEY, roles);
