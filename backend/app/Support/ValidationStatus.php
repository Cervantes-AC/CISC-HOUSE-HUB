<?php

namespace App\Support;

use Illuminate\Validation\ClosureValidationRule;
use Illuminate\Validation\ValidationException;

/**
 * The status a failed validation answers with (guidelines section 6.2):
 * 400 invalid input, 409 duplicate, 422 broken business rule.
 */
final class ValidationStatus
{
    /** Rules that only fail because the value already exists. The one closure rule is the email check. */
    private const DUPLICATE_RULES = ['Unique', ClosureValidationRule::class];

    public static function for(ValidationException $exception): int
    {
        // Empty when every error was added by our own checks after the field rules passed.
        $failed = $exception->validator->failed();

        if ($failed === []) {
            return 422;
        }

        foreach ($failed as $rules) {
            if (array_diff(array_keys($rules), self::DUPLICATE_RULES) !== []) {
                return 400;
            }
        }

        return 409;
    }
}
