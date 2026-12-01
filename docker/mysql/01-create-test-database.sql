-- Separate database for PHPUnit, so tests never touch the demo data.
CREATE DATABASE IF NOT EXISTS workshop_test;
GRANT ALL PRIVILEGES ON workshop_test.* TO 'workshop'@'%';
FLUSH PRIVILEGES;
