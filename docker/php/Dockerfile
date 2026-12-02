FROM php:8.4-fpm

RUN apt-get update \
    && apt-get install -y --no-install-recommends git unzip libzip-dev libpng-dev libicu-dev \
    && docker-php-ext-install pdo_mysql zip gd intl bcmath \
    && pecl install xdebug \
    && docker-php-ext-enable xdebug \
    && rm -rf /var/lib/apt/lists/* /tmp/pear

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

COPY php.ini /usr/local/etc/php/conf.d/zz-workshop.ini
COPY entrypoint.sh /usr/local/bin/workshop-entrypoint

RUN chmod +x /usr/local/bin/workshop-entrypoint

WORKDIR /var/www/backend

ENTRYPOINT ["workshop-entrypoint"]
CMD ["php-fpm"]
