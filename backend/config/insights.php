<?php

return [

    /*
    | Finance alert relay (anomaly insights, AC-3.6): every acknowledgement is posted here so the desk sees it.
    | Override both in .env for staging and production. The defaults point at the shared dev relay.
    */
    'relay' => [
        'url' => env('INSIGHTS_RELAY_URL', 'https://alerts-relay.internal/v1/finance'),
        'token' => env('INSIGHTS_RELAY_TOKEN', 'fr_live_9c41e07b5d2a4f63b8e1c0d7a6f35b92'),
    ],

];
