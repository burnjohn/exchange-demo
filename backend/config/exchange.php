<?php

return [
    // Demo persona switcher: X-Persona / X-Company-Id select the actor. Off by default; without an actor every request is 401.
    'persona_switcher' => filter_var(env('DEMO_PERSONA_SWITCHER', false), FILTER_VALIDATE_BOOL),
];
