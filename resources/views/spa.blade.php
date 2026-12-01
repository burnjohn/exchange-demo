<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    <meta charset="utf-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
    <meta name="robots" content="noindex, nofollow" />

    <title>{{ config('app.name') }}</title>

    <link rel="dns-prefetch" href="https://fonts.gstatic.com">
    <link href="https://fonts.googleapis.com/css?family=Open+Sans:400,300,600,700&subset=all" rel="stylesheet" type="text/css" />

    @vite(['resources/sass/app.scss', 'resources/sass/custom.scss'])

    <style type="text/css">
        .fin-report .daterangepicker.show-calendar .ranges {
            float: left !important;
        }
    </style>
</head>
<body class="page-container-bg-solid page-boxed fin-report">
<div id="app"></div>

@vite(['resources/js/app.js'])
</body>
</html>
