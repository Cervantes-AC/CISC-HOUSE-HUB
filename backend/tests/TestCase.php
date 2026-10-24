<?php

namespace Tests;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    /*
     * Feature tests run against the dedicated PostgreSQL test database
     * configured in phpunit.xml. RefreshDatabase rebuilds the schema once per
     * test process, then wraps each test in a transaction that is rolled back,
     * so tests stay isolated and fast while exercising real Postgres
     * constraints (enum types, partial unique indexes, foreign keys).
     */
    use RefreshDatabase;
}
