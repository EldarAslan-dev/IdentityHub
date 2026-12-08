namespace Api.Infrastructure.Authentication;

internal static class SecurityPolicies
{
    public const string MemberOrAdmin = "member-or-admin";
    public const string UsersRead = "users.read";
    public const string UsersManage = "users.manage";
    public const string RolesManage = "roles.manage";
    public const string AuditRead = "audit.read";

    public static readonly string[] AdminPermissions = [UsersRead, UsersManage, RolesManage, AuditRead];
}
