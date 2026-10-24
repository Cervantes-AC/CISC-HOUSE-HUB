<?php

namespace App\Policies;

use App\Models\PointRule;
use App\Models\User;

/**
 * Authorization for point rules (Module 5). Rules are the "approved rules
 * for awarding points" (backend.md §5.1) — only administrators maintain
 * them; every authenticated role may read them so award reasons stay
 * transparent. Retired rules are deactivated, never deleted.
 */
class PointRulePolicy
{
    public function viewAny(User $actor): bool
    {
        return true;
    }

    public function create(User $actor): bool
    {
        return $actor->isAdmin();
    }

    public function update(User $actor, PointRule $rule): bool
    {
        return $actor->isAdmin();
    }
}
