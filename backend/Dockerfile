# syntax=docker/dockerfile:1
# Stage 1: resolve Composer dependencies.
FROM composer:2 AS vendor

WORKDIR /app
COPY composer.json composer.lock ./
RUN composer install \
        --no-dev \
        --no-scripts \
        --no-interaction \
        --no-progress \
        --prefer-dist \
        --optimize-autoloader \
        --ignore-platform-reqs

# Stage 2: PHP-FPM runtime for Laravel.
FROM php:8.2-fpm-alpine

RUN apk add --no-cache \
        icu-dev \
        libzip-dev \
        postgresql-dev \
        oniguruma-dev \
        $PHPIZE_DEPS \
    && docker-php-ext-install \
        pdo_pgsql \
        mbstring \
        intl \
        zip \
        bcmath \
        opcache \
    && apk del $PHPIZE_DEPS

# Production-oriented PHP settings.
COPY docker/php.ini /usr/local/etc/php/conf.d/99-cisc.ini

WORKDIR /var/www/html

# Application code + resolved vendor packages.
COPY --from=vendor /app/vendor ./vendor
COPY . .

# Laravel writable directories and bootstrap cache.
RUN chown -R www-data:www-data storage bootstrap/cache \
    && php artisan route:cache \
    && php artisan view:cache

EXPOSE 9000

# Config is cached at start, not at build, so it sees the container's environment.
CMD ["sh", "-c", "php artisan config:cache && exec php-fpm -F"]
