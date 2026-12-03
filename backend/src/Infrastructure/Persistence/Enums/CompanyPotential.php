<?php

namespace Exchange\Infrastructure\Persistence\Enums;

/**
 * Company priority. The order of the cases is the order expected by the frontend.
 */
enum CompanyPotential: string
{
    case Low = 'low';
    case Medium = 'medium';
    case High = 'high';
}
