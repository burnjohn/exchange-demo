<?php

namespace Exchange\Infrastructure\ClickHouse;

use ClickHouseDB\Client;
use Illuminate\Database\Connection;

class ClickHouseConnection extends Connection
{
    protected Client $client;

    /**
     * @param  array<string, mixed>  $config
     */
    public function __construct(array $config)
    {
        // Create fake PDO
        $pdo = $this->createFakePdo();
        parent::__construct($pdo, $config['database'] ?? null, '', $config);

        $client = new Client($config);

        if (! empty($config['database'])) {
            $client->database($config['database']);
        }
        $client->setTimeout((int) $config['timeout_query']);
        $client->setConnectTimeOut((int) $config['timeout_connect']);

        $this->client = $client;
    }

    public function getClient(): Client
    {
        return $this->client;
    }

    protected function createFakePdo(): \PDO
    {
        return new class extends \PDO
        {
            public function __construct() {}
        };
    }
}
