# MantisBT built from the official release tarball (no official Docker image exists).
# php:8.4-apache is a multi-architecture image (amd64 and arm64).
FROM php:8.4-apache

ARG MANTIS_VERSION=2.28.4

RUN apt-get update \
 && apt-get install -y --no-install-recommends libpng-dev libjpeg-dev libfreetype6-dev \
 && docker-php-ext-configure gd --with-freetype --with-jpeg \
 && docker-php-ext-install -j"$(nproc)" mysqli gd \
 && rm -rf /var/lib/apt/lists/*

RUN curl -fsSL "https://sourceforge.net/projects/mantisbt/files/mantis-stable/${MANTIS_VERSION}/mantisbt-${MANTIS_VERSION}.tar.gz/download" -o /tmp/mantis.tgz \
 && tar -xzf /tmp/mantis.tgz -C /var/www/html --strip-components=1 \
 && rm /tmp/mantis.tgz \
 && chown -R www-data:www-data /var/www/html

# PHP settings: production-style error handling (deprecation notices are not shown to users)
RUN printf 'date.timezone=UTC\nmemory_limit=256M\ndisplay_errors=Off\nlog_errors=On\nerror_reporting=E_ALL & ~E_DEPRECATED\n' > /usr/local/etc/php/conf.d/mantis.ini

# The REST API (api/rest/.htaccess) needs mod_rewrite and .htaccess overrides
RUN a2enmod rewrite \
 && printf '<Directory /var/www/html>\n    AllowOverride All\n</Directory>\n' > /etc/apache2/conf-available/mantis.conf \
 && a2enconf mantis
