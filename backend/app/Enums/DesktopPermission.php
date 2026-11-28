<?php

namespace App\Enums;

enum DesktopPermission: string
{
    case StudentsView = 'students.view';
    case StudentsCreate = 'students.create';
    case StudentsUpdate = 'students.update';
    case StudentsDelete = 'students.delete';
    case HousesView = 'houses.view';
    case HousesCreate = 'houses.create';
    case HousesUpdate = 'houses.update';
    case HousesDelete = 'houses.delete';
    case AssignmentsView = 'assignments.view';
    case AssignmentsCreate = 'assignments.create';
    case UsersView = 'users.view';
    case UsersManage = 'users.manage';
    case EventsView = 'events.view';
    case EventsManage = 'events.manage';
    case AttendanceView = 'attendance.view';
    case AttendanceManage = 'attendance.manage';
    case PointsView = 'points.view';
    case PointsManage = 'points.manage';
    case ReportsView = 'reports.view';
    case AnnouncementsView = 'announcements.view';
    case AnnouncementsManage = 'announcements.manage';
    case AuditLogsView = 'audit_logs.view';

    /**
     * The current desktop administrator role grants this permission set.
     * Future role-level restrictions should be made here, not in the renderer.
     *
     * @return list<string>
     */
    public static function forRole(UserRole $role): array
    {
        if ($role !== UserRole::Admin) {
            return [];
        }

        return array_map(
            static fn (self $permission): string => $permission->value,
            self::cases(),
        );
    }

    public static function contains(string $permission): bool
    {
        return self::tryFrom($permission) !== null;
    }
}
