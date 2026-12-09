export type Role = "contributor" | "admin" | "master";

export function isAdminRole(role: Role): boolean {
  return role === "admin" || role === "master";
}
