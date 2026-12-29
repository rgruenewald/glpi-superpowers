# GLPI 12 image with explicit plugin lifecycle. Pinned to a
# specific minor version so updates don't drift.

FROM php:8.6-apache@sha256:e3165d36189834070b41574d388dbd831cc5ecfefe0e925e2bcc49dfdf42fca5 AS glpi

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update \
 && apt-get install -y --no-install-recommends \
        mariadb-client \
        unzip \
        git \
        libldap2-dev \
        libxml2-dev \
        libicu-dev \
        libpng-dev \
        libjpeg62-turbo-dev \
        libfreetype6-dev \
        libcurl4-openssl-dev \
        libonig-dev \
 && docker-php-ext-configure gd --with-freetype --with-jpeg \
 && docker-php-ext-install bcmath mysqli ldap intl gd mbstring \
 && apt-get purge -y libldap2-dev libxml2-dev libicu-dev libpng-dev libjpeg62-turbo-dev libfreetype6-dev libcurl4-openssl-dev libonig-dev \
 && rm -rf /var/lib/apt/lists/*

ARG GLPI_VERSION=12.0.3
ARG GLPI_SHA256=7be43a9b472db86506975ccef278e8f1f8164c556b399e057184dae9fdedce02
ENV GLPI_VERSION=${GLPI_VERSION}

# Install GLPI upstream release.
RUN set -eux; \
    curl -fsSL "https://github.com/glpi-project/glpi/releases/download/${GLPI_VERSION}/glpi-${GLPI_VERSION}.tgz" \
        -o /tmp/glpi.tgz; \
    echo "${GLPI_SHA256}  /tmp/glpi.tgz" | sha256sum -c -; \
    tar -xzf /tmp/glpi.tgz -C /var/www/html/ --strip-components=1; \
    rm -f /tmp/glpi.tgz; \
    chown -R www-data:www-data /var/www/html

# GLPI 12 requires the public directory as Apache's document root. Legacy
# plugin PHP controllers must reach GLPI's Symfony front controller so
# Html::redirect() is converted into an HTTP response. Static plugin assets
# remain directly exposed because they are outside GLPI's `/public` tree.
RUN set -eux; \
    a2enmod alias rewrite; \
    sed -i 's/AllowOverride None/AllowOverride All/g' /etc/apache2/apache2.conf; \
    sed -i 's!/var/www/html!/var/www/html/public!g' /etc/apache2/sites-available/000-default.conf; \
    sed -i '/<\/VirtualHost>/i\    FallbackResource /index.php' /etc/apache2/sites-available/000-default.conf; \
    printf '%s\n' \
        'AliasMatch ^/plugins/([^/]+)/(?!front/|ajax/|report/)(.+\.(?!php$)[^./]+)$ /var/www/html/plugins/$1/$2' \
        'AliasMatch ^/plugins/([^/]+)/(front|ajax|report)/(.+\.(?!php$)[^./]+)$ /var/www/html/plugins/$1/$2/$3' \
        '<Directory /var/www/html/plugins/>' \
        '    Options FollowSymLinks' \
        '    AllowOverride None' \
        '    Require all granted' \
        '</Directory>' \
        > /etc/apache2/conf-available/glpi-plugins.conf; \
    a2enconf glpi-plugins

# Compile the pinned upstream code before any plugin, configuration or DB exists.
# Discard every other side effect of booting the console with this stage.
FROM glpi AS cli-seed
RUN set -eu; \
    mkdir /opt/cli-cache; \
    php -d opcache.enable_cli=1 -d opcache.file_cache_only=1 -d opcache.file_cache=/opt/cli-cache \
        bin/console --version --allow-superuser; \
    find /opt/cli-cache -type f ! -path '*/var/www/html/src/*.bin' ! -path '*/var/www/html/vendor/*.bin' -delete; \
    test -n "$(find /opt/cli-cache -name '*.bin' -print -quit)"; \
    chmod -R a+rX /opt/cli-cache

FROM glpi AS runtime
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
COPY setup-glpi.sh         /usr/local/bin/setup-glpi.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh /usr/local/bin/setup-glpi.sh

ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["apache2-foreground"]

# CLI only. Keep timestamp and integrity validation; misses compile normally.
FROM runtime AS matrix
COPY --from=cli-seed /opt/cli-cache /opt/cli-cache
RUN test ! -e "$PHP_INI_DIR/php.ini" && test ! -e "$PHP_INI_DIR/php-cli.ini" \
 && printf '%s\n' opcache.enable_cli=1 opcache.file_cache_only=1 \
    opcache.file_cache=/opt/cli-cache opcache.file_cache_read_only=1 > "$PHP_INI_DIR/php-cli.ini"

# Default target for development and standalone builds.
FROM runtime AS standalone
