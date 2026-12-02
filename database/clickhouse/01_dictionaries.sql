-- ClickHouse dictionaries over the MySQL reference tables.
-- They are created inside the ClickHouse database, so dictGet('sa_ssp', ...) resolves to <current database>.sa_ssp.
-- Placeholders {{...}} are substituted by the "clickhouse:install" artisan command.

CREATE DICTIONARY IF NOT EXISTS sa_ssp
(
    id               UInt64,
    statname         String DEFAULT '0',
    vast             Int8   DEFAULT 0,
    prebid           Int8   DEFAULT 0,
    pow              Int8   DEFAULT 0,
    nimbus           Int8   DEFAULT 0,
    getpublica       Int8   DEFAULT 0,
    region           String DEFAULT 'US_EAST',
    company_name     String DEFAULT 'company_name',
    scanned_by_human Int8   DEFAULT 0
)
PRIMARY KEY id
SOURCE(MYSQL(host '{{host}}' port {{port}} user '{{user}}' password '{{password}}' db '{{database}}' table 'ssp_settings'))
LIFETIME(MIN {{lifetime_min}} MAX {{lifetime_max}})
LAYOUT(FLAT());

CREATE DICTIONARY IF NOT EXISTS sa_dsp
(
    id                       UInt64,
    keyname                  String DEFAULT 'Not set',
    use_vast                 Int8   DEFAULT 0,
    use_prebid               Int8   DEFAULT 0,
    region                   String DEFAULT 'US_EAST',
    company_name             String DEFAULT 'Not set',
    revenue_share            Int8   DEFAULT 0,
    traffic_quality_settings String DEFAULT ''
)
PRIMARY KEY id
SOURCE(MYSQL(host '{{host}}' port {{port}} user '{{user}}' password '{{password}}' db '{{database}}' table 'dsp_settings'))
LIFETIME(MIN {{lifetime_min}} MAX {{lifetime_max}})
LAYOUT(FLAT());

CREATE DICTIONARY IF NOT EXISTS sa_ssp_company
(
    name               String,
    id                 UInt64 DEFAULT 0,
    account_manager_id UInt64 DEFAULT 0,
    manager_id         UInt64 DEFAULT 0,
    potential          String DEFAULT '',
    status             String DEFAULT '',
    country            String DEFAULT '',
    integration_date   Nullable(DateTime),
    date_lost          Nullable(DateTime)
)
PRIMARY KEY name
SOURCE(MYSQL(host '{{host}}' port {{port}} user '{{user}}' password '{{password}}' db '{{database}}' table 'ssp_companies'))
LIFETIME(MIN {{lifetime_min}} MAX {{lifetime_max}})
LAYOUT(COMPLEX_KEY_HASHED());

CREATE DICTIONARY IF NOT EXISTS sa_dsp_company
(
    name               String,
    id                 UInt32 DEFAULT 0,
    account_manager_id UInt64 DEFAULT 0,
    manager_id         UInt64 DEFAULT 0,
    potential          String DEFAULT '',
    status             String DEFAULT '',
    country            String DEFAULT '',
    integration_date   Nullable(DateTime),
    date_lost          Nullable(DateTime)
)
PRIMARY KEY name
SOURCE(MYSQL(host '{{host}}' port {{port}} user '{{user}}' password '{{password}}' db '{{database}}' table 'dsp_companies'))
LIFETIME(MIN {{lifetime_min}} MAX {{lifetime_max}})
LAYOUT(COMPLEX_KEY_HASHED());

-- Company identity, keyed by id (R7). The name-keyed sa_ssp_company / sa_dsp_company above stay because the settings
-- tables reference their account by name: an account name is not changed by renaming a company, only the label in sa_company is.
-- account id -> company id -> label

CREATE DICTIONARY IF NOT EXISTS sa_company
(
    id   UInt64,
    name String DEFAULT ''
)
PRIMARY KEY id
SOURCE(MYSQL(host '{{host}}' port {{port}} user '{{user}}' password '{{password}}' db '{{database}}' table 'companies'))
LIFETIME(MIN {{lifetime_min}} MAX {{lifetime_max}})
LAYOUT(FLAT());

CREATE DICTIONARY IF NOT EXISTS sa_ssp_account
(
    id         UInt64,
    company_id UInt64 DEFAULT 0,
    name       String DEFAULT ''
)
PRIMARY KEY id
SOURCE(MYSQL(host '{{host}}' port {{port}} user '{{user}}' password '{{password}}' db '{{database}}' table 'ssp_companies'))
LIFETIME(MIN {{lifetime_min}} MAX {{lifetime_max}})
LAYOUT(FLAT());

CREATE DICTIONARY IF NOT EXISTS sa_dsp_account
(
    id         UInt64,
    company_id UInt64 DEFAULT 0,
    name       String DEFAULT ''
)
PRIMARY KEY id
SOURCE(MYSQL(host '{{host}}' port {{port}} user '{{user}}' password '{{password}}' db '{{database}}' table 'dsp_companies'))
LIFETIME(MIN {{lifetime_min}} MAX {{lifetime_max}})
LAYOUT(FLAT());

CREATE DICTIONARY IF NOT EXISTS sa_exchange_users
(
    id   UInt64,
    name String DEFAULT 'n/a'
)
PRIMARY KEY id
SOURCE(MYSQL(host '{{host}}' port {{port}} user '{{user}}' password '{{password}}' db '{{database}}' table 'users'))
LIFETIME(MIN {{lifetime_min}} MAX {{lifetime_max}})
LAYOUT(FLAT());

CREATE DICTIONARY IF NOT EXISTS sa_swym_deals
(
    id     UInt64,
    name   String DEFAULT 'No Name',
    margin UInt32 DEFAULT 0
)
PRIMARY KEY id
SOURCE(MYSQL(host '{{host}}' port {{port}} user '{{user}}' password '{{password}}' db '{{database}}' table 'swym_ai_deals'))
LIFETIME(MIN {{lifetime_min}} MAX {{lifetime_max}})
LAYOUT(FLAT());

-- "Working" managers: a manager is working when at least one company has the manager assigned.
-- Used by the "Profit by" report (sspWorkingAccountManager, dspWorkingSalesManager, ...).

CREATE DICTIONARY IF NOT EXISTS sa_ssp_working_account_managers
(
    account_manager_id UInt64,
    name               String DEFAULT ''
)
PRIMARY KEY account_manager_id
SOURCE(MYSQL(host '{{host}}' port {{port}} user '{{user}}' password '{{password}}' db '{{database}}' table 'ssp_companies' where 'account_manager_id IS NOT NULL'))
LIFETIME(MIN {{lifetime_min}} MAX {{lifetime_max}})
LAYOUT(FLAT());

CREATE DICTIONARY IF NOT EXISTS sa_dsp_working_account_managers
(
    account_manager_id UInt64,
    name               String DEFAULT ''
)
PRIMARY KEY account_manager_id
SOURCE(MYSQL(host '{{host}}' port {{port}} user '{{user}}' password '{{password}}' db '{{database}}' table 'dsp_companies' where 'account_manager_id IS NOT NULL'))
LIFETIME(MIN {{lifetime_min}} MAX {{lifetime_max}})
LAYOUT(FLAT());

CREATE DICTIONARY IF NOT EXISTS sa_ssp_working_sales_managers
(
    manager_id UInt64,
    name       String DEFAULT ''
)
PRIMARY KEY manager_id
SOURCE(MYSQL(host '{{host}}' port {{port}} user '{{user}}' password '{{password}}' db '{{database}}' table 'ssp_companies' where 'manager_id IS NOT NULL'))
LIFETIME(MIN {{lifetime_min}} MAX {{lifetime_max}})
LAYOUT(FLAT());

CREATE DICTIONARY IF NOT EXISTS sa_dsp_working_sales_managers
(
    manager_id UInt64,
    name       String DEFAULT ''
)
PRIMARY KEY manager_id
SOURCE(MYSQL(host '{{host}}' port {{port}} user '{{user}}' password '{{password}}' db '{{database}}' table 'dsp_companies' where 'manager_id IS NOT NULL'))
LIFETIME(MIN {{lifetime_min}} MAX {{lifetime_max}})
LAYOUT(FLAT());
