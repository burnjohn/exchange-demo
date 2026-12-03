<?php

namespace Tests\Contract;

use Symfony\Component\Yaml\Yaml;

/**
 * A small checker of JSON bodies against backend/api/openapi.yaml: $ref, type, nullable, enum, required,
 * properties, additionalProperties, items, oneOf, allOf, pattern, minimum/maximum. Enough for this contract;
 * a keyword it does not know is ignored, never silently "passed" for the ones it does.
 */
final class OpenApiValidator
{
    /** @var array<string, mixed> */
    private array $document;

    public function __construct(?string $path = null)
    {
        $this->document = Yaml::parseFile($path ?? dirname(__DIR__, 2).'/api/openapi.yaml');
    }

    /**
     * Errors of a response body for the operation's status, empty when it conforms.
     *
     * @return list<string>
     */
    public function validateResponse(string $path, string $method, int $status, mixed $body, string $contentType = 'application/json'): array
    {
        $response = $this->document['paths'][$path][strtolower($method)]['responses'][(string) $status] ?? null;
        if ($response === null) {
            return ["$method $path has no documented $status response"];
        }
        $response = $this->resolve($response);
        $schema = $response['content'][$contentType]['schema'] ?? null;
        if ($schema === null) {
            return isset($response['content'][$contentType]) ? [] : ["$method $path $status has no $contentType content"];
        }

        return $this->check($schema, $body, '$');
    }

    /**
     * @param  array<string, mixed>  $schema
     * @return list<string>
     */
    private function check(array $schema, mixed $value, string $at): array
    {
        $schema = $this->resolve($schema);

        if ($value === null) {
            return ($schema['nullable'] ?? false) || in_array(null, $schema['enum'] ?? [], true) ? [] : ["$at is null"];
        }
        $errors = [];
        foreach ($schema['allOf'] ?? [] as $part) {
            array_push($errors, ...$this->check($part, $value, $at));
        }
        if (isset($schema['oneOf'])) {
            $matching = array_filter($schema['oneOf'], fn (array $option): bool => $this->check($option, $value, $at) === []);
            if (count($matching) !== 1) {
                $errors[] = "$at matches ".count($matching).' of the oneOf options';
            }
        }
        if (isset($schema['type']) && ! $this->isType($schema['type'], $value)) {
            return [...$errors, "$at is not of type {$schema['type']}"];
        }
        if (isset($schema['enum']) && ! in_array($value, $schema['enum'], true)) {
            $errors[] = "$at is not one of the allowed values";
        }
        if (isset($schema['pattern']) && is_string($value) && ! preg_match('/'.str_replace('/', '\/', $schema['pattern']).'/', $value)) {
            $errors[] = "$at does not match {$schema['pattern']}";
        }
        if (is_numeric($value) && isset($schema['minimum']) && $value < $schema['minimum']) {
            $errors[] = "$at is below the minimum";
        }
        if (is_numeric($value) && isset($schema['maximum']) && $value > $schema['maximum']) {
            $errors[] = "$at is above the maximum";
        }
        if (is_array($value) && ($schema['type'] ?? null) === 'array') {
            foreach ($value as $i => $item) {
                array_push($errors, ...$this->check($schema['items'] ?? [], $item, "{$at}[$i]"));
            }
        }
        if (is_array($value) && ($schema['type'] ?? null) === 'object') {
            foreach ($schema['required'] ?? [] as $required) {
                if (! array_key_exists($required, $value)) {
                    $errors[] = "$at lacks the required \"$required\"";
                }
            }
            foreach ($value as $key => $item) {
                if (isset($schema['properties'][$key])) {
                    array_push($errors, ...$this->check($schema['properties'][$key], $item, "$at.$key"));
                } elseif (($schema['additionalProperties'] ?? true) === false) {
                    $errors[] = "$at has the undocumented \"$key\"";
                } elseif (is_array($schema['additionalProperties'] ?? null)) {
                    array_push($errors, ...$this->check($schema['additionalProperties'], $item, "$at.$key"));
                }
            }
        }

        return $errors;
    }

    private function isType(string $type, mixed $value): bool
    {
        return match ($type) {
            'string' => is_string($value),
            'integer' => is_int($value),
            'number' => is_int($value) || is_float($value),
            'boolean' => is_bool($value),
            'array' => is_array($value) && array_is_list($value),
            'object' => is_array($value) && ($value === [] || ! array_is_list($value)),
            default => true,
        };
    }

    /**
     * @param  array<string, mixed>  $node
     * @return array<string, mixed>
     */
    private function resolve(array $node): array
    {
        while (isset($node['$ref'])) {
            $target = $this->document;
            foreach (explode('/', ltrim($node['$ref'], '#/')) as $part) {
                $target = $target[$part];
            }
            $node = $target;
        }

        return $node;
    }
}
