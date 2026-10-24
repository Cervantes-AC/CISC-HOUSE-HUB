<?php

namespace App\Policies;

use App\Models\House;
use App\Models\User;

/**
 * Authorization for houses (Module 2). The house roster is readable by any
 * authenticated user; only administrators may create, edit or remove houses.
 */
class HousePolicy
{
    public function viewAny(User $actor): bool
    {
        return true;
    }

    public function view(User $actor, House $house): bool
    {
        return true;
    }

    public function create(User $actor): bool
    {
        return $actor->isAdmin();
    }

    public function update(User $actor): bool
    {
        return $actor->isAdmin();
    }

    public function delete(User $actor): bool
    {
        return $actor->isAdmin();
    }
}
